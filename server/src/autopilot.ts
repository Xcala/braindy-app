// Free action ("autopilot", carta blanca) per brand: NickMark lets a brand's requests go straight to work. The plan is
// approved on arrival and the request is queued; the worker on Nicolas's PC (server/worker/run.ts) picks it up and runs
// a Claude Code session in the brand's workspace folder for that kind of request.
// Set on brands/{id}.autopilot = { on, publish, workspaces: { web: "C:\level", default: "G:\..." }, plan?, credits?, extra? }
// (workspace keys are request categories).
// Credits (Nicolas 2026-12-04, prices of «Planes Braindy: dos puertas»): each new request costs credits from the
// brand's monthly allowance (plan inicio 10,000 · pro 20,000 · equipo 30,000, or `credits` set by hand, plus
// `extra.{YYYY-MM}` refills). Changes and follow-ups on work already paid are free. Without credits left the request
// is not queued: it waits for Nicolas at the plan gate, as before carta blanca. No plan and no credits = no limit.
// Bought refills (12-05) are lots that last 3 years and are used only after the month runs out (creditBank.ts).
import { FieldValue } from 'firebase-admin/firestore';
import type { DocumentSnapshot } from 'firebase-admin/firestore';
import { db } from './firebase.js';
import { logError } from './guard.js';
import { monthOf } from './usage.js';
import { adminUids, pushTo } from './push/send.js';
import { bankOf, drawFromLots } from './creditBank.js';
import { catalogItem } from './catalog.js';

export type Autopilot = { on: boolean; publish: boolean; workspaces: Record<string, string> };

export const AUTOPILOT_PLANS: Record<string, number> = { inicio: 10_000, pro: 20_000, equipo: 30_000 };
export const COST = { site: 50, design: 200, video: 1_000 } as const;

const SITE_TITLE = /^\s*(ajuste del sitio|site adjustment)\b/i;
const VIDEO = /\b(video|v[ií]deo|reel|reels|motion|animaci[oó]n|tiktok|short)\b/i;

/** Credits one new request costs: site adjustment 50, video 1,000, campaign 200 per piece, anything else 200. */
export function costOf(req: DocumentSnapshot): number {
  // A request picked from the catalog costs that item's price (Nicolas 2026-12-06).
  const item = catalogItem(req.get('catalogId'));
  if (item) return item.credits;
  const title = String(req.get('title') ?? '');
  if (req.get('siteAdjust') === true || SITE_TITLE.test(title)) return COST.site;
  const text = `${title} ${req.get('subcategory') ?? ''} ${req.get('formatType') ?? ''}`;
  if (req.get('category') === 'multimedia' && VIDEO.test(text) || VIDEO.test(title)) return COST.video;
  // A campaign costs the sum of its pieces (Nicolas 2026-12-04): one design per channel, 1 to 12.
  if (req.get('category') === 'marketing') return COST.design * Math.max(1, Math.min(12, Math.floor(Number(req.get('pieces')) || 1)));
  return COST.design;
}

/** left = planLeft + bank: everything the brand can spend now. */
export type Credits = { limit: number; extra: number; used: number; planLeft: number; bank: number; bankUntil: string | null; left: number; month: string; plan: string | null };

/** The brand's carta-blanca credits this month, or null when it has no limit. */
export async function creditsOf(brandId: string, brand?: DocumentSnapshot): Promise<Credits | null> {
  const b = brand ?? await db.doc(`brands/${brandId}`).get();
  const plan = String(b.get('autopilot.plan') ?? '') || null;
  const own = b.get('autopilot.credits');
  const limit = typeof own === 'number' ? own : plan ? AUTOPILOT_PLANS[plan] ?? null : null;
  if (limit === null) return null;
  const month = monthOf();
  const extra = Number(b.get(`autopilot.extra.${month}`) ?? 0) || 0;
  // A brand files tens of requests a month: summing them here avoids a composite index for sum().
  const snap = await db.collection(`brands/${brandId}/requests`).where('apMonth', '==', month).select('apCredits', 'apBank').get();
  // What came out of bought lots (apBank) does not count against the month.
  const reqUsed = snap.docs.reduce((t, d) => t + (Number(d.get('apCredits')) || 0) - (Number(d.get('apBank')) || 0), 0);
  // Paid rounds of changes (rounds.ts, from the 4th): a round given back (waived) does not count.
  const ch = await db.collection(`brands/${brandId}/creditCharges`).where('month', '==', month).get();
  const used = reqUsed + ch.docs.filter((d) => !d.get('waived')).reduce((t, d) => t + (Number(d.get('credits')) || 0) - (Number(d.get('bank')) || 0), 0);
  const planLeft = Math.max(0, limit + extra - used);
  const { bank, bankUntil } = await bankOf(brandId);
  return { limit, extra, used, planLeft, bank, bankUntil, left: planLeft + bank, month, plan };
}

/** The folder for a request category: its own one, or the brand's default. */
export const workspaceFor = (a: Autopilot, category: string) => a.workspaces[category] || a.workspaces.default || null;

export async function autopilotOf(brandId: string): Promise<Autopilot | null> {
  const a = (await db.doc(`brands/${brandId}`).get()).get('autopilot') as Partial<Autopilot> | undefined;
  return a?.on && a.workspaces?.default ? { on: true, publish: !!a.publish, workspaces: { ...a.workspaces } } : null;
}

/** Out of credits: the request waits for Nicolas at the plan gate and his phone hears about it. */
async function outOfCredits(brandId: string, req: DocumentSnapshot, cost: number, c: Credits) {
  await req.ref.update({ autopilotHold: { why: 'sin_creditos', cost, left: c.left, at: FieldValue.serverTimestamp() } });
  const name = String((await db.doc(`brands/${brandId}`).get()).get('name') ?? brandId);
  await pushTo(await adminUids(), {
    kind: 'requests', tag: `ap-${req.id}`, url: `/requests/${req.id}?brand=${encodeURIComponent(brandId)}`,
    title: { es: `${name} sin créditos de carta blanca`, en: `${name} is out of carta blanca credits` },
    body: { es: `«${String(req.get('title') ?? '')}» cuesta ${cost} y quedan ${c.left}: espera tu aprobación.`,
      en: `«${String(req.get('title') ?? '')}» costs ${cost} with ${c.left} left: it waits for your approval.` },
  }).catch(() => undefined);
}

/** Queues a request for the worker. With `approvePlan`, the plan gate opens on its own. Never throws. */
export async function queueWork(brandId: string, requestId: string, reason: 'new' | 'changes' | 'comment', approvePlan = false) {
  try {
    if (!(await autopilotOf(brandId))) return false;
    const ref = db.doc(`brands/${brandId}/requests/${requestId}`);
    const now = FieldValue.serverTimestamp();
    // A new request pays its credits; one already paid (changes, comments) does not pay again.
    let charge: Record<string, unknown> = {};
    if (reason === 'new') {
      const req = await ref.get();
      const credits = await creditsOf(brandId);
      if (credits && !req.get('apMonth')) {
        const cost = costOf(req);
        // The month first; what it lacks comes from the bought lots, all or nothing.
        const need = Math.max(0, cost - credits.planLeft);
        if (credits.left < cost || !(await drawFromLots(brandId, need))) { await outOfCredits(brandId, req, cost, credits); return false; }
        charge = { apCredits: cost, apMonth: credits.month, ...(need ? { apBank: need } : {}) };
      }
    }
    await db.runTransaction(async tx => {
      const current = await tx.get(ref);
      const state = current.get('producer') === 'chatgpt' ? 'chatgpt_pending' : 'queued';
      tx.update(ref, {
        ...charge,
        work: { state, reason, queuedAt: now },
        ...(approvePlan ? { 'plan.approved': true, 'plan.approvedAt': now, 'plan.approvedBy': 'autopilot', stage: 'work' } : {}),
        updatedAt: now,
      });
    });
    return true;
  } catch (e) {
    logError(e, { where: 'autopilot', brandId, requestId });
    return false;
  }
}
