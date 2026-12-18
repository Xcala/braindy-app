// Requests from the Braindy connector: list open ones, create one, and deliver a version (files + notes) that goes
// straight to the client for approval, signed by NickMark. Same records and logic as the app (requests.ts).
import { randomUUID } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { owner, type Producer } from '../assignment.js';
import { db } from '../firebase.js';
import { bucket, createRequest, publishVersion } from '../requests.js';
import { contentTypeOf } from '../lib/mime.js';
import { whatsappConfigured } from '../whatsapp.js';
import { relayDelivery } from '../wa/relay.js';
import { assertOwnBrand } from './brandGuard.js';
import { holdForNico, laneOf, noteForDigest } from './lanes.js';

export type FileWriter = { name: string; size: number; write: (file: ReturnType<ReturnType<typeof bucket>['file']>, contentType: string) => Promise<void> };

export async function listRequests(brandId: string, all = false, producer: Producer = 'claude') {
  const query = db.collection(`brands/${brandId}/requests`).orderBy('createdAt', 'desc').limit(40);
  const docs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
  let page = await query.get();
  while (page.size) {
    for (const d of page.docs) {
      if (owner(d) !== producer) continue;
      if (!all && (d.get('cancelled') || !['in_production', 'to_approve'].includes(d.get('status')))) continue;
      docs.push(d);
      if (docs.length === 40) break;
    }
    if (docs.length === 40 || page.size < 40) break;
    page = await query.startAfter(page.docs[page.size - 1]!).get();
  }
  // A client decision is stored on the published version. Nico's private note lives on held.
  const versions = docs.filter(d => !d.get('held') && d.get('status') === 'in_production' && d.get('latestVersion'))
    .map(d => d.ref.collection('versions').doc(d.get('latestVersion')));
  const changes = new Map<string, string>();
  if (versions.length) {
    for (const v of await db.getAll(...versions, { fieldMask: ['approval'] })) {
      if (v.get('approval.state') === 'changes_requested') changes.set(v.ref.parent.parent!.id, String(v.get('approval.note') ?? ''));
    }
  }
  return docs.map(d => ({
    id: d.id, title: String(d.get('title') ?? ''),
    status: String(d.get('status') ?? '') + (d.get('cancelled') ? ' · CANCELADO por el cliente' : ''),
    stage: String(d.get('stage') ?? ''), versionCount: Number(d.get('versionCount') ?? 0),
    dueDate: d.get('dueDate') ?? null, cancelled: !!d.get('cancelled'), changes: changes.get(d.id),
    held: (d.get('held') ?? null) as { versionId?: string; note?: string } | null,
  }));
}

export async function newRequest(brandId: string, uid: string, r: { text: string; title?: string; category?: string; dueDate?: string; links?: string[] }, producer: Producer) {
  const out = await createRequest(brandId, uid, {
    title: r.title ?? r.text.split('\n')[0].slice(0, 80), category: r.category ?? '', dueDate: r.dueDate ?? '',
    cards: { product: { text: r.text, links: r.links ?? [] } }, language: 'Español',
  }, producer);
  if ('error' in out) throw new Error(out.error === 'invalid_category' ? 'Categoría desconocida: déjala vacía y la app la deduce del texto.' : out.error === 'group_brand' ? 'Eso es un grupo: elige una de sus empresas (cada pedido va a una sola marca).' : out.error);
  return out.requestId;
}

/** Creates version n+1 with the given files and uploads them. Its lane (lanes.ts) decides: to the client now, or held for Nicolas. */
export async function deliverVersion(brandId: string, requestId: string, uid: string, files: FileWriter[], notes: string, o: { seen?: boolean; hold?: boolean } = {}) {
  if (!files.length) throw new Error('Una versión necesita al menos un archivo.');
  if (files.length > 20) throw new Error('Máximo 20 archivos por versión.');
  await assertOwnBrand(brandId, files.map((f) => f.name));
  const reqRef = db.doc(`brands/${brandId}/requests/${requestId}`);
  // A brand check that ran and did not pass blocks the delivery (no check at all: Nicolas delivering by hand).
  const cur = await reqRef.get();
  if (cur.get('cancelled')) throw new Error('El cliente canceló esta solicitud: no se entrega. Si debe seguir, que la vuelva a abrir desde la app.');
  const q = cur.get('quality') as { passed?: boolean; score?: number } | undefined;
  if (q && q.passed === false) throw new Error(`La revisión de marca no pasó (${q.score}/100). Corrige y vuelve a revisar con braindy_quality_report antes de entregar.`);
  const n = await db.runTransaction(async (tx) => {
    const r = await tx.get(reqRef);
    if (!r.exists) throw new Error(`No existe la solicitud ${requestId} en esta marca.`);
    const next = Number(r.get('versionCount') ?? 0) + 1;
    tx.update(reqRef, { versionCount: next });
    return next;
  });
  const stored = [];
  for (const f of files) {
    const name = f.name.replace(/[\\/\r\n]/g, '_').slice(0, 200);
    const contentType = contentTypeOf(name);
    const storagePath = `brands/${brandId}/requests/${requestId}/v${n}/${randomUUID()}-${name}`;
    await f.write(bucket().file(storagePath), contentType);
    stored.push({ name, contentType, size: f.size, storagePath });
  }
  const { lane, why } = await laneOf(brandId, cur, n, notes, cur.get('overflow') ? { hold: true } : o);
  await reqRef.collection('versions').doc(`v${n}`).set({
    n, files: stored, notes: notes.slice(0, 4000), reason: '', brain: null, via: 'connector',
    published: false, approval: { state: 'pending' }, createdAt: FieldValue.serverTimestamp(), createdBy: uid, lane, laneWhy: why,
  });
  if (cur.get('work.state') === 'chatgpt_pending') {
    await db.runTransaction(async tx => {
      const latest = await tx.get(reqRef);
      if (latest.get('work.state') === 'chatgpt_pending' && cur.get('work.queuedAt')?.isEqual(latest.get('work.queuedAt'))) {
        tx.update(reqRef, { 'work.state': 'done' });
      }
    });
  }
  if (lane === 'nico') { await holdForNico(brandId, cur, `v${n}`, why); return { n, lane, why, notice: null }; }
  const r = await publishVersion(brandId, requestId, `v${n}`, uid);
  if ('error' in r) throw new Error(`La versión v${n} quedó guardada pero no se publicó (${r.error}).`);
  // On the PC there is no WhatsApp key: the backend sends the notice.
  if (lane === 'after') await noteForDigest(brandId, cur, `v${n}`).catch(() => undefined);
  if (!whatsappConfigured()) return { n, lane, why, notice: { status: await relayDelivery(brandId, requestId, `v${n}`) } };
  return { n, lane, why, notice: r.notice };
}
