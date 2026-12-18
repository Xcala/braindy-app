import { randomUUID } from 'node:crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import { busy } from '../assignment.js';

type Doc = FirebaseFirestore.DocumentSnapshot;
type Input = { action: 'list' | 'claim' | 'release'; brandId?: string; requestId?: string; key?: string };
const slotRef = () => db.doc('dispatch/chatgpt');
const enabled = (b: Doc) => b.exists && b.get('autopilot.on') === true && !!b.get('autopilot.workspaces.default')
  && b.get('kind') !== 'group' && (b.get('status') ?? 'active') === 'active';

function untouched(r: Doc) {
  return r.exists && r.get('automaticIntake') === true && r.get('work.reason') === 'new'
    && r.get('plan.approved') === true && r.get('status') === 'in_production' && r.get('stage') === 'work'
    && r.get('versionCount') === 0 && !r.get('cancelled') && !r.get('held') && !r.get('latestVersion')
    && !r.get('work.startedAt') && !r.get('work.retried') && !r.get('work.log') && !r.get('work.current')
    && !r.get('work.steps') && !r.get('quality') && !r.get('autopilotHold') && !busy(r);
}

function reason(r: Doc, running: string[]) {
  if (!untouched(r) || r.get('producer') !== 'claude' || r.get('work.state') !== 'queued'
      || r.get('from') || r.get('siteAdjust') || r.get('cards.product.files')?.length
      || !['graphic', 'branding', 'social', 'marketing'].includes(r.get('category'))) return null;
  const since = r.get('work.queuedAt')?.toMillis?.();
  if (!since) return null;
  if (running.includes(r.ref.parent.parent!.id)) return 'brand_busy';
  if (running.length >= 2) return 'two_running';
  return Date.now() - since >= 15 * 60_000 ? 'waiting' : null;
}

const brief = (r: Doc) => ({
  brandId: r.ref.parent.parent!.id, requestId: r.id, title: r.get('title'), category: r.get('category'),
  dueDate: r.get('dueDate'), format: r.get('format'), language: r.get('language'), cards: r.get('cards'),
});

// A single reservation across brands. An abandoned, unstarted job returns on the next check.
// Only the server-side slot stores the release key. Manual transfers always win.
async function reservation(uid: string, release?: string) {
  return db.runTransaction(async tx => {
    const slot = await tx.get(slotRef());
    if (!slot.exists) return null;
    const r = await tx.get(db.doc(slot.get('path')));
    if (!r.exists || !r.get('overflow') || r.get('producer') !== 'chatgpt'
        || r.get('work.state') !== 'chatgpt_pending' || r.get('versionCount') !== 0 || r.get('cancelled')) {
      tx.delete(slotRef());
      return null;
    }
    const expired = slot.get('until').toMillis() <= Date.now();
    if ((expired || release === slot.get('key')) && untouched(r)) {
      tx.update(r.ref, { producer: 'claude', automaticIntake: false, overflow: FieldValue.delete(),
        'work.state': 'queued', updatedAt: FieldValue.serverTimestamp() });
      tx.delete(slotRef());
      tx.set(db.collection('audit').doc(), { type: 'overflow_return', expired, by: uid, path: r.ref.path, at: FieldValue.serverTimestamp() });
      return { returned: true };
    }
    return { reserved: true, brandId: r.ref.parent.parent!.id, requestId: r.id, expired };
  });
}

export async function sharedQueue(uid: string, input: Input) {
  if (input.action === 'release' && !input.key) throw new Error('Falta la clave de la reserva.');
  const prior = await reservation(uid, input.action === 'release' ? input.key : undefined);
  if (input.action === 'release') return prior ?? { returned: false };
  if (prior && 'reserved' in prior) return prior;

  const brands = (await db.collection('brands').where('autopilot.on', '==', true).get()).docs.filter(enabled);
  const rows = (await Promise.all(brands.map(async b =>
    (await b.ref.collection('requests').where('work.state', 'in', ['running', 'queued']).get()).docs))).flat();
  const running = rows.filter(r => r.get('work.state') === 'running' && r.get('producer') !== 'chatgpt').map(r => r.ref.parent.parent!.id);
  const offers = rows.filter(r => reason(r, running)).sort((a, b) =>
    String(a.get('dueDate') || '9999').localeCompare(String(b.get('dueDate') || '9999'))
    || a.get('work.queuedAt').toMillis() - b.get('work.queuedAt').toMillis());
  if (input.action === 'list') {
    const ready = await Promise.all(offers.slice(0, 20).map(async r =>
      (await r.ref.collection('comments').limit(1).get()).empty ? { ...brief(r), reason: reason(r, running) } : null));
    return { running: running.length, offers: ready.filter(Boolean).slice(0, 10) };
  }
  const target = offers.find(r => r.id === input.requestId && r.ref.parent.parent!.id === input.brandId);
  if (!target) throw new Error('Pedido no disponible.');
  const key = randomUUID();
  return db.runTransaction(async tx => {
    const slot = await tx.get(slotRef());
    const brand = await tx.get(target.ref.parent.parent!);
    const r = await tx.get(target.ref);
    if (slot.exists || !enabled(brand)) throw new Error('Cola ocupada o marca inactiva.');
    const why = reason(r, running);
    if (!why || !r.updateTime || !target.updateTime.isEqual(r.updateTime)) throw new Error('El pedido cambió. Vuelve a consultar.');
    if (!(await tx.get(r.ref.collection('comments').limit(1))).empty) throw new Error('El pedido tiene comentarios.');
    const at = FieldValue.serverTimestamp();
    tx.create(slotRef(), { path: r.ref.path, key, until: Timestamp.fromMillis(Date.now() + 55 * 60_000) });
    tx.update(r.ref, { producer: 'chatgpt', 'work.state': 'chatgpt_pending', overflow: { why, at }, updatedAt: at });
    tx.set(db.collection('audit').doc(), { type: 'overflow_claim', by: uid, path: r.ref.path, why, at });
    return { claimed: true, key, ...brief(r) };
  });
}
