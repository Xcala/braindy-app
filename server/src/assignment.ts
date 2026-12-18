import { randomUUID } from 'node:crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { db } from './firebase.js';

export type Producer = 'chatgpt' | 'claude';
export function owner(r: FirebaseFirestore.DocumentSnapshot): Producer {
  // The existing worker owns the legacy queue, including requests opened on the web.
  return r.get('producer') === 'chatgpt' ? 'chatgpt' : 'claude';
}

export function busy(r: FirebaseFirestore.DocumentSnapshot) {
  return r.get('work.state') === 'running' || Number(r.get('productionLock.until')?.toMillis?.() ?? 0) > Date.now();
}

export function known(p?: Producer): Producer {
  if (!p) throw new Error('Conector sin identificar. Revisa la conexión en Braindy.');
  return p;
}

// Exclude simultaneous handoffs during multi-step writes (including uploads). Expire on process failure.
export async function assigned<T>(brand: string, id: string, provider: Producer | undefined, action: () => Promise<T>) {
  if (!brand || !id || brand.includes('/') || id.includes('/')) throw new Error('Solicitud inválida.');
  const ref = db.doc(`brands/${brand}/requests/${id}`);
  const key = randomUUID();
  await db.runTransaction(async tx => {
    const r = await tx.get(ref);
    if (!r.exists) throw new Error('No existe esa solicitud.');
    if (owner(r) !== known(provider)) throw new Error('Solicitud asignada a otro asistente. Reasígnala en Braindy.');
    if (r.get('productionLock.until')?.toMillis?.() > Date.now()) throw new Error('Operación en curso. Intenta de nuevo.');
    tx.update(ref, { productionLock: { key, until: Timestamp.fromMillis(Date.now() + 30 * 60_000) } });
  });
  try {
    return await action();
  } finally {
    await db.runTransaction(async tx => {
      if ((await tx.get(ref)).get('productionLock.key') === key) tx.update(ref, { productionLock: FieldValue.delete() });
    });
  }
}
