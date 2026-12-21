// Braindy Wrap 2026: writes what NickMark adds by hand (volume, wins, closing note) to brands/{id}/wrap/2026, from
// video/wrap/marcas.mjs (the same source as the videos). Dry run by default; --write applies; --release also publishes.
//   npx tsx scripts/wrap/extras.ts [--write] [--release] [brand1,brand2]
import { readFileSync } from 'node:fs';
import { FieldValue } from 'firebase-admin/firestore';
import { bucket } from '../../src/requests.js';
import { db } from '../../src/firebase.js';
import { refreshWrap } from '../../src/wrap/compute.js';
// @ts-expect-error plain .mjs data file shared with the video recorder
import { MARCAS } from '../../../video/wrap/marcas.mjs';

type M = { volume: Record<string, unknown>; wins: Array<{ n: string; label: string }>; note: string; hits?: Array<{ kind: string; title: string; file: string }> };
const HITOS = new URL('../../../video/wrap/hitos/', import.meta.url);
const write = process.argv.includes('--write'), release = process.argv.includes('--release');
const only = process.argv.slice(2).find((a) => !a.startsWith('--'))?.split(',');
for (const [id, m] of Object.entries(MARCAS as Record<string, M>)) {
  if (only && !only.includes(id)) continue;
  if (!(await db.doc(`brands/${id}`).get()).exists) { console.log('NO EXISTE', id); continue; }
  console.log(`${id}: volumen ${m.volume.total} · ${m.wins.length} logros · nota «${m.note}»${release ? ' · publicar' : ''}`);
  if (!write) continue;
  const data = await refreshWrap(id);
  // The milestone pictures go to Storage (served signed); the wrap keeps only their paths.
  const hits = [];
  for (const [i, h] of (m.hits ?? []).slice(0, 4).entries()) {
    const path = `brands/${id}/wrap/2026/hit-${i + 1}.jpg`;
    await bucket().file(path).save(readFileSync(new URL(h.file, HITOS)), { contentType: 'image/jpeg', resumable: false });
    hits.push({ kind: h.kind, title: h.title, path });
  }
  // The symbol for the cover circle: no text, already fitted inside the circle (video/wrap/simbolos.py).
  const sym = new URL(`../../../video/wrap/simbolos/${id}.png`, import.meta.url);
  let logo: string | null = null;
  try { logo = `brands/${id}/wrap/2026/logo.png`; await bucket().file(logo).save(readFileSync(sym), { contentType: 'image/png', resumable: false }); } catch { logo = null; }
  await db.doc(`brands/${id}/wrap/2026`).set({ volume: m.volume, wins: m.wins.slice(0, 4), hits, ...(logo ? { logo } : {}), note: m.note.slice(0, 280),
    ...(release ? { released: true } : {}), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  console.log(`   escrito · ${data.requests} pedidos en el año · ${hits.length} hitos`);
}
if (!write) console.log('Simulación: no se escribió nada (usa --write).');
process.exit(0);
