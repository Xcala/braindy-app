// Brain Wrap: dry run. Computes every active brand's year and prints what each would show; writes nothing.
// Usage: tsx scripts/wrap-report.ts [brandId]
import { db } from '../src/firebase.js';
import { computeWrap } from '../src/wrap/compute.js';

const only = process.argv[2];
const brands = (await db.collection('brands').select('name', 'kind', 'status').get()).docs
  .filter((b) => (only ? b.id === only : b.get('kind') !== 'group' && b.get('status') !== 'archived' && b.id !== 'braindy'));
for (const b of brands) {
  try {
    const d = await computeWrap(b.id);
    const cards = [d.requests, d.months.some(Boolean), d.categories.length, d.pieces, d.brain, d.word, d.hour, d.style, d.results, d.piece].filter(Boolean).length;
    console.log(`${d.brandName.padEnd(28)} pedidos ${String(d.requests).padStart(3)} · piezas ${d.pieces?.delivered ?? 0} (1ª ${d.pieces?.firstTry ?? '-'}/10) · brain ${d.brain?.id ?? '-'} · palabra ${d.word ? `«${d.word.text}» ${d.word.n}` : '-'} · hora ${d.hour ? `${d.hour.h}:${String(d.hour.m).padStart(2, '0')}` : '-'} · estilo ${d.style ? `${d.style.key} ${d.style.value}` : '-'} · result ${d.results ? `${d.results.reach}/${d.results.sessions}` : '-'} · pieza ${d.piece?.title.slice(0, 24) ?? '-'} · ${d.welcome ? 'BIENVENIDA' : `${cards} datos`}`);
  } catch (e) { console.log(`${b.id}: error ${(e as Error).message}`); }
}
process.exit(0);
