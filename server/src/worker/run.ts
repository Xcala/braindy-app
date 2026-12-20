// Free-action worker on Nicolas's PC, started at logon by Windows Task Scheduler in --watch mode (scripts/worker.vbs).
// Takes one queued request of a brand on autopilot, downloads its files, and runs a headless Claude Code session in
// the brand's workspace folder for that kind of request. The session does the work, publishes it and delivers a
// version through the Braindy connector. Uses his gcloud login (application default credentials), like the connector.
// Run: node node_modules/tsx/dist/cli.mjs server/src/worker/run.ts [--watch]   (from the main checkout; without
// --watch it takes one job and exits)
import {randomUUID} from 'node:crypto';
import {appendFileSync} from 'node:fs';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, createWriteStream } from 'node:fs';
import { homedir, hostname } from 'node:os';
import { join } from 'node:path';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import { bucket } from '../requests.js';
import { COST, autopilotOf, costOf, workspaceFor, type Autopilot } from '../autopilot.js';
import { keepAwake } from './awake.js';
import { buildPrompt, type Job } from './prompt.js';
import { smallEdit } from './savings.js';
import { selected } from './relay.js';
import { pilot } from './pilot.js';
import { brandContext } from '../brains/context.js';
import { ensureSteps, setStep, seedSteps } from '../brains/steps.js';
import { watchSocialSync } from './socialSync.js';
import { watchPublish } from './publish.js';

const HOME = process.env.BRAINDY_WORKER_DIR ?? join(homedir(), 'braindy-worker');
const MAX_MS = 2 * 60 * 60 * 1000; // a session gets two hours at most
/** Sessions at once (Nicolas 2026-12-17: «hazlo»): two, never two of the same brand. BRAINDY_WORKER_SLOTS overrides. */
const SLOTS = Math.max(1, Math.min(3, Number(process.env.BRAINDY_WORKER_SLOTS ?? 2) || 2));
const lockOf = (slot: number) => join(HOME, slot ? `worker-${slot}.lock` : 'worker.lock');
/** Brands with a session running in this process: a second slot never takes the same brand (same folders). */
const activeBrands = new Set<string>();
// A wait this long beats the «quick first» order, so a video never waits forever behind site tweaks.
const STARVE_MS = 30 * 60_000;
const now = FieldValue.serverTimestamp;

function takeLock(slot: number): boolean {
  mkdirSync(join(HOME, 'logs'), { recursive: true });
  const lock = lockOf(slot);
  if (existsSync(lock)) {
    const since = Number(readFileSync(lock, 'utf8').split(' ')[1] ?? 0);
    if (Date.now() - since < MAX_MS + 10 * 60_000) return false; // another run is still working
  }
  writeFileSync(lock, `${process.pid} ${Date.now()}`);
  return true;
}

/** Sessions that died without reporting (PC turned off mid-run) go back to the queue once. */
async function recoverStale(brandId: string) {
  const snap = await db.collection(`brands/${brandId}/requests`).where('work.state', '==', 'running').get();
  for (const d of snap.docs) {
    const started = d.get('work.startedAt') as Timestamp | undefined;
    if (started && Date.now() - started.toMillis() > MAX_MS + 10 * 60_000) {
      const retried = d.get('work.retried') === true;
      await d.ref.update({ 'work.state': retried ? 'failed' : 'queued', 'work.retried': true, 'work.summary': 'La sesión se interrumpió.' });
    }
  }
}

type Next = { brandId: string; brandName: string; auto: Autopilot; ref: FirebaseFirestore.DocumentReference; quick: boolean };

/** The next job across every autopilot brand (2026-12-17): quick ones first (a site tweak before a video), then the
 *  oldest; anything waiting over 30 minutes goes first whatever its size. Skips brands another slot is working on. */
async function nextJob(): Promise<Next | null> {
  const brands = await db.collection('brands').where('autopilot.on', '==', true).get();
  const all: Array<Next & { cost: number; at: number }> = [];
  for (const b of brands.docs) {
    if (activeBrands.has(b.id)) continue;
    const auto = await autopilotOf(b.id);
    if (!auto) continue;
    await recoverStale(b.id);
    const q = await db.collection(`brands/${b.id}/requests`).where('work.state', '==', 'queued').limit(10).get();
    for (const d of q.docs) {
      if (d.get('producer') === 'chatgpt') continue;
      // A round of changes or a comment re-uses the piece: it is quicker than the request's first round.
      const cost = d.get('work.reason') === 'new' ? costOf(d) : Math.min(costOf(d), COST.design);
      all.push({ brandId: b.id, brandName: String(b.get('name') ?? b.id), auto, ref: d.ref, quick: costOf(d) <= COST.site, cost, at: d.get('work.queuedAt')?.toMillis?.() ?? 0 });
    }
  }
  const late = (j: { at: number }) => Date.now() - j.at > STARVE_MS;
  all.sort((x, y) => Number(late(y)) - Number(late(x)) || (late(x) ? 0 : x.cost - y.cost) || x.at - y.at);
  return all[0] ?? null;
}

async function claim(ref: FirebaseFirestore.DocumentReference) {
  return db.runTransaction(async (tx) => {
    const r = await tx.get(ref);
    if (r.get('producer') === 'chatgpt' || r.get('work.state') !== 'queued') return false;
    tx.update(ref, { 'work.state': 'running', 'work.startedAt': now(), 'work.host': hostname() });
    return true;
  });
}

/** The client's files (request and comments) land in <workspace>/_braindy/<requestId>/archivos. */
async function download(brandId: string, assetIds: string[], dir: string) {
  const out: string[] = [];
  mkdirSync(dir, { recursive: true });
  for (const id of [...new Set(assetIds)].slice(0, 40)) {
    const a = await db.doc(`brands/${brandId}/assets/${id}`).get();
    const path = a.get('storagePath') as string | undefined;
    if (!path) continue;
    const name = String(a.get('title') ?? id).replace(/[\\/:*?"<>|]/g, '_');
    const target = join(dir, name);
    await bucket().file(path).download({ destination: target }).then(() => out.push(target)).catch(() => null);
  }
  return out;
}

/** The approved piece a request starts from («Adapt to every format», «More like this»): its files, next to the client's. */
async function downloadSource(brandId: string, from: { requestId?: string; versionId?: string } | undefined, dir: string) {
  if (!from?.requestId || !from.versionId) return [];
  const v = await db.doc(`brands/${brandId}/requests/${from.requestId}/versions/${from.versionId}`).get();
  const out: string[] = [];
  mkdirSync(dir, { recursive: true });
  for (const f of ((v.get('files') as Array<{ name?: string; storagePath?: string }> | undefined) ?? []).slice(0, 40)) {
    if (!f.storagePath?.startsWith(`brands/${brandId}/`)) continue;
    const target = join(dir, String(f.name ?? 'archivo').replace(/[\\/:*?"<>|]/g, '_'));
    await bucket().file(f.storagePath).download({ destination: target }).then(() => out.push(target)).catch(() => null);
  }
  return out;
}

const QUICK_MODEL = process.env.BRAINDY_QUICK_MODEL ?? 'sonnet';
const LIMIT = /hit your .{0,40}limit|usage limit reached|limit · resets/i;
const LOGIN = /Failed to authenticate|Please run \/login|Invalid API key|claude auth login/i;

/** Windows notification on Nicolas's PC, at most once an hour per kind, so a stuck worker never goes unnoticed. */
const lastAlert = new Map<string, number>();
function alertPc(kind: string, title: string, body: string) {
  if (Date.now() - (lastAlert.get(kind) ?? 0) < 60 * 60_000) return;
  lastAlert.set(kind, Date.now());
  const esc = (t: string) => t.replace(/[<>&'"]/g, '');
  const ps = `[Windows.UI.Notifications.ToastNotificationManager,Windows.UI.Notifications,ContentType=WindowsRuntime]>$null;`
    + `[Windows.Data.Xml.Dom.XmlDocument,Windows.Data.Xml.Dom.XmlDocument,ContentType=WindowsRuntime]>$null;`
    + `$x=New-Object Windows.Data.Xml.Dom.XmlDocument;$x.LoadXml('<toast scenario="reminder"><visual><binding template="ToastGeneric"><text>${esc(title)}</text><text>${esc(body)}</text></binding></visual><actions><action content="OK" arguments="ok"/></actions></toast>');`
    + `[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe').Show([Windows.UI.Notifications.ToastNotification]::new($x))`;
  const encoded = Buffer.from(ps, 'utf16le').toString('base64');
  try { spawn('powershell', ['-NoProfile', '-EncodedCommand', encoded], { stdio: 'ignore', windowsHide: true }).on('error', () => undefined); } catch { /* an alert never breaks the worker */ }
  console.log(`worker: alert ${kind}: ${title}`);
}

function runClaude(cwd: string, prompt: string, logFile: string, sessionId: string, model?: string): Promise<{ code: number | null; tail: string }> {
  return new Promise((resolve) => {
    const log = createWriteStream(logFile);
    let tail = '';
    const p = spawn('claude', ['-p', '--session-id', sessionId, '--permission-mode', 'bypassPermissions', '--output-format', 'text', ...(model ? ['--model', model] : [])], {
      cwd, shell: true, env: { ...process.env, BRAINDY_UID: 'autopilot' },
    });
    const keep = (d: Buffer) => { log.write(d); tail = (tail + d.toString()).slice(-4000); };
    p.stdout.on('data', keep); p.stderr.on('data', keep);
    const timer = setTimeout(() => p.kill(), MAX_MS);
    p.on('close', (code) => { clearTimeout(timer); log.end(); resolve({ code, tail }); });
    p.stdin.end(prompt);
  });
}

type Outcome = 'none' | 'busy' | 'ran' | 'login' | 'limit';

async function runNext(slot = 0): Promise<Outcome> {
  if (!takeLock(slot)) { console.log('worker: another run is active'); return 'busy'; }
  let brand = '';
  try {
    const job = await nextJob();
    if (!job) { console.log('worker: nothing queued'); return 'none'; }
    // Another slot took this brand while we were reading the queue: leave it to that slot.
    if (activeBrands.has(job.brandId)) return 'busy';
    brand = job.brandId; activeBrands.add(brand);
    if (!(await claim(job.ref))) { console.log('worker: taken by another run'); return 'ran'; }
    const r = await job.ref.get();
    const requestId = job.ref.id;
    const category = String(r.get('category') ?? 'other');
    const cwd = workspaceFor(job.auto, category);
    if (!cwd || !existsSync(cwd)) {
      await job.ref.update({ 'work.state': 'failed', 'work.finishedAt': now(), 'work.summary': `No encuentro la carpeta de trabajo (${cwd ?? 'sin carpeta'}).` });
      return 'ran';
    }
    const comments = await job.ref.collection('comments').orderBy('createdAt').limitToLast(30).get();
    const versions = await job.ref.collection('versions').orderBy('n').get();
    const assetIds = [
      ...((r.get('cards.product.files') as Array<{ assetId: string }> | undefined) ?? []).map((f) => f.assetId),
      ...comments.docs.flatMap((c) => ((c.get('files') as Array<{ assetId?: string }> | undefined) ?? []).map((f) => f.assetId ?? '')),
    ].filter(Boolean);
    // A new round of work: the four Brains start again from the top (the client sees them move).
    const trial = selected({brandId:job.brandId, requestId}, process.env.BRAINDY_RELAY_TARGET);
    const steps = seedSteps(r.data()!);
    const folder = join(cwd, '_braindy', requestId);
    const files = await download(job.brandId, assetIds, join(folder, 'archivos'));
    const source = await downloadSource(job.brandId, r.get('from'), join(folder, 'pieza-aprobada'));
    const jobData: Job = {
      brandId: job.brandId, brandName: job.brandName, requestId, category, publish: job.auto.publish, folder, files, source,
      cwd, workspaces: job.auto.workspaces, steps,
      title: String(r.get('title') ?? ''), text: String(r.get('cards.product.text') ?? ''), dueDate: r.get('dueDate') ?? null,
      reason: String(r.get('work.reason') ?? 'new'),
      comments: comments.docs.map((c) => ({ kind: String(c.get('kind') ?? 'comment'), text: String(c.get('text') ?? '') })).filter((c) => c.text),
      versions: versions.docs.map((v) => ({ n: Number(v.get('n')), state: String(v.get('approval.state') ?? ''), note: String(v.get('approval.note') ?? '') })),
    };
    const logFile = join(HOME, 'logs', `${new Date().toISOString().replace(/[:.]/g, '-')}-${job.brandId}-${requestId}.log`);
    console.log(`worker[${slot}]: ${job.brandId}/${requestId} in ${cwd}${job.quick ? ' (quick)' : ''}`);
    // Site tweaks (the 50-credit kind) run on the lighter model: they finish sooner and spend less of the usage limit.
    let code: number | null;
    let tail: string;
    if (trial) {
      try {
        const ctx = await brandContext(job.brandId);
        tail = await pilot(jobData, HOME, logFile, ctx.text,
          async (role,state,reused) => {
            const live = await job.ref.get();
            if (live.get('producer') === 'chatgpt' || live.get('work.state') !== 'running') throw Error('ownership');
            if (role === 'researcher' && state === 'doing') await ensureSteps(job.ref,true);
            await setStep(job.ref,role,state,reused ? (ctx.lang === 'es' ? 'Reutilizado' : 'Reused') : undefined);
          },
          team => buildPrompt({ ...jobData, publish:false }, team));
        code = 0;
        writeFileSync(logFile, 'Pilot finished. See pilot/usage.jsonl.\n',{mode:0o600});
      } catch {
        await db.runTransaction(async tx => {
          const live = await tx.get(job.ref);
          if (live.get('producer') !== 'chatgpt' && live.get('work.state') === 'running') {
            tx.update(job.ref, { 'work.state':'failed', 'work.current':null, 'work.finishedAt':now(),
              'work.summary':'Piloto detenido. Revisar antes de continuar.' });
          }
        });
        return 'ran';
      }
    } else {
      const previous = r.get('work.steps') as Job['steps'] | undefined;
      const minor = !assetIds.length && !r.get('from') && comments.size===1 && smallEdit(jobData)
        && previous?.length===4 && previous.every(s=>s.state==='done');
      if (minor && previous) {
        jobData.steps=previous.map(s=>s.brain==='creator'||s.brain==='builder'
          ? {brain:s.brain,state:'todo',task:s.task} : s);
        await job.ref.update({'work.steps':jobData.steps,'work.current':null,quality:FieldValue.delete()});
      } else jobData.steps=await ensureSteps(job.ref,true);
      const sessionId=randomUUID();
      try {
        appendFileSync(join(HOME,'orders.jsonl'),JSON.stringify({session:sessionId,brand:job.brandId,request:requestId,at:new Date().toISOString()})+'\n',{mode:0o600});
      } catch { console.warn('Could not record order attribution'); }
      ({ code, tail } = await runClaude(cwd, buildPrompt(jobData,undefined,!!minor), logFile, sessionId, job.quick ? QUICK_MODEL : undefined));
    }
    // Claude Code logged out on this PC: nothing was done, so the request waits for the next run.
    if (!trial && LOGIN.test(tail)) {
      await job.ref.update({ 'work.state': 'queued', 'work.summary': 'Claude Code no tiene sesión iniciada en el PC (claude → /login).', 'work.log': logFile });
      console.log('worker: Claude Code needs /login');
      alertPc('login', 'Braindy: el robot no tiene sesión de Claude', 'Los pedidos en carta blanca están en espera. Abre una terminal y escribe: claude setup-token');
      return 'login';
    }
    // Quota exhaustion never launches a second model.
    if (!trial && LIMIT.test(tail)) {
      await job.ref.update({ 'work.state': 'queued', 'work.summary': 'En espera: Claude llegó a su límite de uso; se retoma solo.', 'work.log': logFile });
      console.log('worker: usage limit on every model');
      alertPc('limit', 'Braindy: Claude llegó a su límite de uso', 'Los pedidos en carta blanca esperan y se retoman solos cada 30 minutos.');
      return 'limit';
    }
    const result = /RESULTADO:\s*(listo|fallo|falta)([^\n]*)/i.exec(tail);
    const missing = result?.[1]?.toLowerCase() === 'falta' ? result[2]!.replace(/^[\s:—-]+/, '').slice(0, 1000) : null;
    const ok = code === 0 && result?.[1]?.toLowerCase() === 'listo';
    // Done: whoever was still on it finished. Failed: the steps stay where they stopped.
    const left = ((await job.ref.get()).get('work.steps') as Array<{ state: string }> | undefined) ?? [];
    await job.ref.update({
      ...(ok ? { 'work.steps': left.map((s) => (s.state === 'doing' ? { ...s, state: 'done' } : s)), 'work.current': null } : {}),
      'work.state': ok ? 'done' : 'failed', 'work.finishedAt': now(), 'work.log': logFile,
      'work.summary': (result?.[2] ?? tail.slice(-600)).replace(/^[\s:—-]+/, '').slice(0, 1000),
      // What the client must send (shown in the request with an upload box; a note with it re-queues the work).
      'work.missing': missing,
    });
    return 'ran';
  } finally {
    if (brand) activeBrands.delete(brand);
    rmSync(lockOf(slot), { force: true });
  }
}

/** --watch: stays open (started at logon) and listens for queued requests of autopilot brands, so a session starts
 *  as soon as a client's WhatsApp message queues work, with no polling. Listener errors exit; Task Scheduler restarts. */
function watch() {
  let pausedUntil = 0, limits = 0;
  const busy = new Set<number>(), again = new Set<number>();
  // One loop per slot: each takes jobs until the queue is empty (or holds only brands another slot is on).
  const slotLoop = async (slot: number) => {
    if (Date.now() < pausedUntil) return;
    if (busy.has(slot)) { again.add(slot); return; }
    busy.add(slot); keepAwake(true);
    try {
      do {
        again.delete(slot);
        let r: Outcome | undefined;
        // A slot that started before another one hit the limit checks the pause again before each job; else it took the
        // job the other had just put back and spent a second session on the same limit (PequeLoop, 12-19: 21 sessions).
        while (Date.now() >= pausedUntil && (r = await runNext(slot)) === 'ran') { limits = 0; if (slot === 0) for (let s = 1; s < SLOTS; s++) void slotLoop(s); }
        if (Date.now() < pausedUntil) break;
        if (r === 'login' || r === 'limit') {
          // On the limit, wait longer each time it is still there (30 min, 1 h, 2 h, up to 4 h), so a weekly cap is not retried all day.
          const wait = r === 'login' ? 10 * 60_000 : Math.min(240, 30 * 2 ** limits++) * 60_000;
          pausedUntil = Date.now() + wait; console.log(`worker: paused ${wait / 60_000} min (${r})`); setTimeout(() => void drain(), wait + 1000); break;
        }
      } while (again.has(slot));
    } catch (e) { console.error(`worker[${slot}] failed`, e); } finally { busy.delete(slot); if (!busy.size) keepAwake(false); }
  };
  // Slots start a few seconds apart so two never read the same queue at the same instant.
  const drain = () => { for (let s = 0; s < SLOTS; s++) setTimeout(() => void slotLoop(s), s * 4000); };
  const fail = (e: unknown) => { console.error('worker: listener failed', e); process.exit(1); };
  const subs = new Map<string, () => void>();
  db.collection('brands').where('autopilot.on', '==', true).onSnapshot((s) => {
    const ids = new Set(s.docs.map((d) => d.id));
    for (const [id, off] of subs) if (!ids.has(id)) { off(); subs.delete(id); }
    for (const id of ids) if (!subs.has(id)) {
      subs.set(id, db.collection(`brands/${id}/requests`).where('work.state', '==', 'queued')
        .onSnapshot((q) => { if (!q.empty) void drain(); }, fail));
    }
  }, fail);
  // The calendar's «Update» (Metricool) runs on its own queue, next to the requests.
  watchSocialSync(fail);
  watchPublish(fail);
  console.log(`worker: listening, ${SLOTS} at once (${new Date().toISOString()})`);
}

if (process.argv.includes('--watch')) watch();
else runNext().then(() => process.exit(0)).catch((e) => { console.error('worker failed', e); rmSync(lockOf(0), { force: true }); process.exit(1); });
