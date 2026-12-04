// Braindy Wrap 2026, «el de todos»: the year of the 20 brands together, kept on brand «braindy» (admin only, not released).
// NickMark sees it from his Home card (/wrap?me=1). Figures as in video/wrap/general.mjs.   npx tsx scripts/wrap/braindy.ts [--write]
import { readFileSync } from 'node:fs';
import { FieldValue } from 'firebase-admin/firestore';
import { bucket } from '../../src/requests.js';
import { db } from '../../src/firebase.js';

const ID = 'braindy';
const HITOS = new URL('../../../video/wrap/hitos/', import.meta.url);
const volume = { total: 15000, photos: 0, videos: 0, designs: 0, social: 0, since: '', who: '', times: 0 };
const wins = [{ n: '299', label: 'reuniones con clientes' }, { n: '300+', label: 'horas de reunión' }, { n: '1.000+', label: 'ajustes' }, { n: '924', label: 'pedidos' }];
const hits = [
  { kind: 'web', title: 'Caobos: su tercera web', file: 'caobos/1.jpg' },
  { kind: 'logo', title: 'Sanuteam: su nuevo logo', file: 'sanuteam/1.jpg' },
  { kind: 'video', title: 'Revista Level: 5.365 vistas', file: 'revista-level/3.jpg' },
  { kind: 'logo', title: 'Muvify: nombre y logo nuevos', file: 'ipark/1.jpg' },
];
const note = '20 marcas, 924 pedidos y más de 15.000 piezas. Detrás, 299 reuniones y más de 1.000 ajustes. En 2027, más.';
if (!(await db.doc(`brands/${ID}`).get()).exists) { console.log('NO EXISTE', ID); process.exit(1); }
console.log(`${ID}: ${wins.length} logros · ${hits.length} hitos`);
if (process.argv.includes('--write')) {
  const out = [];
  for (const [i, h] of hits.entries()) {
    const path = `brands/${ID}/wrap/2026/hit-${i + 1}.jpg`;
    await bucket().file(path).save(readFileSync(new URL(h.file, HITOS)), { contentType: 'image/jpeg', resumable: false });
    out.push({ kind: h.kind, title: h.title, path });
  }
  // The general video (video/wrap/general.mjs) and its cover, played from NickMark's Home card.
  const video = `brands/${ID}/wrap/2026/general.mp4`, poster = `brands/${ID}/wrap/2026/general.jpg`;
  await bucket().file(video).save(readFileSync(new URL('../../../video/wrap/salida/braindy-general.mp4', import.meta.url)), { contentType: 'video/mp4', resumable: false });
  await bucket().file(poster).save(readFileSync(new URL('../../../video/wrap/salida/braindy-general.jpg', import.meta.url)), { contentType: 'image/jpeg', resumable: false });
  await db.doc(`brands/${ID}/wrap/2026`).set({ volume, wins, hits: out, note, video, poster, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  console.log('escrito');
} else console.log('Simulación (usa --write).');
process.exit(0);
