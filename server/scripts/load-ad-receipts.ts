// Loads ad spend receipts (PDF + data) into brands/{id}/adReceipts, the «Recibos de pauta» section of Mi plan › Pagos.
// Dry run by default; --apply writes. Idempotent: the receipt's reference number is its document id, so running it
// again replaces the same receipts instead of adding copies.
//   npx tsx scripts/load-ad-receipts.ts --brand <brandId|name words> --dir <folder> [--apply]
// The folder holds recibos.json ([{ date, from, to, amount, ref, camps:[{ name }] }]) and recibo-meta-<date>.pdf files.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { db } from '../src/firebase.js';
import { getStorage } from 'firebase-admin/storage';
import { FieldValue } from 'firebase-admin/firestore';

// Same bucket as the server's saveFile (src/invoicing/store.ts), without its PDF dependencies.
const bucket = () => getStorage().bucket(process.env.FILES_BUCKET ?? 'braindy-app-files');
const saveFile = async (path: string, bytes: Buffer, contentType: string) => { await bucket().file(path).save(bytes, { contentType, resumable: false }); return path; };
const now = () => FieldValue.serverTimestamp();

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] ?? '' : ''; };
const apply = process.argv.includes('--apply');
const want = arg('--brand').toLowerCase(), dir = arg('--dir'), platform = arg('--platform') || 'Meta';
if (!want || !dir) { console.error('Missing --brand or --dir'); process.exit(1); }

const brands = (await db.collection('brands').select('name').get()).docs.filter((b) => b.id === want || String(b.get('name') ?? '').toLowerCase().includes(want));
if (brands.length !== 1) { console.error(`Expected one brand, found ${brands.length}: ${brands.map((b) => `${b.id} (${b.get('name')})`).join(', ')}`); process.exit(1); }
const brand = brands[0]!;
type Row = { date: string; from: string; to: string; amount: number; ref: string; camps: Array<{ name: string }> };
const rows = JSON.parse(readFileSync(join(dir, 'recibos.json'), 'utf8')) as Row[];
console.log(`${apply ? 'APPLY' : 'DRY RUN'} · ${brand.get('name')} (${brand.id}) · ${rows.length} receipts`);
let total = 0;
for (const r of rows) {
  const bytes = readFileSync(join(dir, `recibo-meta-${r.date}.pdf`));
  const id = `${platform.toLowerCase()}-${r.ref}`;
  total += r.amount;
  console.log(`  ${apply ? 'save' : 'would save'} ${id} · ${r.date} · $${r.amount.toLocaleString('es-CO')} · ${Math.round(bytes.length / 1024)} KB`);
  if (!apply) continue;
  const storagePath = await saveFile(`brands/${brand.id}/billing/ads/${id}.pdf`, bytes, 'application/pdf');
  await db.doc(`brands/${brand.id}/adReceipts/${id}`).set({
    platform, date: r.date, from: r.from, to: r.to, amount: r.amount, currency: 'COP', ref: r.ref,
    campaigns: r.camps.map((c) => c.name), name: `Recibo ${platform} ${r.date} ${r.ref}.pdf`, size: bytes.length, storagePath, at: now(), by: 'script',
  });
}
console.log(`Total $${total.toLocaleString('es-CO')} COP`);
process.exit(0);
