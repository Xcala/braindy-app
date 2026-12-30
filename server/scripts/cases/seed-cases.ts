// Loads the first success cases (seed-data.ts) into `cases`. Idempotent: a case that already exists is left as it is
// (Nicolas may have edited it). Images are uploaded once, with a permanent link. Usage:
//   npx tsx scripts/cases/seed-cases.ts --dry-run      (prints the report, writes nothing)
//   npx tsx scripts/cases/seed-cases.ts                (writes; emulators if FIRESTORE_EMULATOR_HOST is set)
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { db } from '../../src/firebase.js';
import { CASES, OLD, type SeedCase } from './seed-data.js';

import sharp from 'sharp';
const DRY = process.argv.includes('--dry-run');
const ONLY_READY = process.argv.includes('--only-ready'); // first prod load: just the cases ready to show
const BUCKET = process.env.FILES_BUCKET ?? 'braindy-app-files';
const TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

// Photos go up as WebP at most 1600 px wide; logos stay PNG at most 600 px. Proposals open fast on a phone.
async function shrink(file: string, isLogo: boolean): Promise<{ buf: Buffer; ext: string }> {
  const src = readFileSync(file);
  try {
    const img = sharp(src, { animated: false }).rotate();
    if (isLogo) return { buf: await img.resize({ width: 600, withoutEnlargement: true }).png().toBuffer(), ext: '.png' };
    return { buf: await img.resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer(), ext: '.webp' };
  } catch { return { buf: src, ext: extname(file).toLowerCase() }; }
}

async function upload(caseId: string, file: string, isLogo = false) {
  const token = randomUUID();
  const { buf, ext } = await shrink(file, isLogo);
  const path = `cases/${caseId}/${token.slice(0, 12)}${ext}`;
  await getStorage().bucket(BUCKET).file(path).save(buf, {
    resumable: false, contentType: TYPES[ext] ?? 'application/octet-stream',
    metadata: { cacheControl: 'public, max-age=31536000', metadata: { firebaseStorageDownloadTokens: token } },
  });
  const host = process.env.FIREBASE_STORAGE_EMULATOR_HOST ? `http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST}` : 'https://firebasestorage.googleapis.com';
  return { url: `${host}/v0/b/${BUCKET}/o/${encodeURIComponent(path)}?alt=media&token=${token}`, path, alt: '' };
}

async function main() {
  const report = { created: 0, skipped: 0, images: 0, missingFiles: [] as string[] };
  for (const c of [...CASES, ...OLD] as SeedCase[]) {
    if (ONLY_READY && !c.ready) continue;
    const ref = db.doc(`cases/${c.id}`);
    if ((await ref.get()).exists) { report.skipped++; continue; }
    const files = (c.images ?? []).filter((f) => existsSync(f) || (report.missingFiles.push(f), false));
    const logoOk = c.logo && existsSync(c.logo);
    if (c.logo && !logoOk) report.missingFiles.push(c.logo);
    console.log(`${DRY ? '[dry] ' : ''}+ ${c.id.padEnd(20)} ${c.sector.padEnd(10)} ${c.ready ? 'listo' : 'borrador'} · ${files.length} img${logoOk ? ' + logo' : ''}`);
    report.created++; report.images += files.length;
    if (DRY) continue;
    const images = [];
    for (const f of files) images.push(await upload(c.id, f));
    await ref.set({
      name: c.name, sector: c.sector, sectors: c.sectors ?? [], year: c.year ?? '', brandId: null,
      title: c.title ?? '', titleEn: c.titleEn ?? '', summary: c.summary ?? '', summaryEn: c.summaryEn ?? '',
      metrics: c.metrics ?? [], images, logoUrl: logoOk ? (await upload(c.id, c.logo!, true)).url : null, sourceUrl: c.sourceUrl ?? '',
      canShow: !!c.ready, status: c.ready ? 'ready' : 'draft', seeded: true,
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    });
  }
  console.log(`\n${DRY ? 'Simulación' : 'Hecho'}: ${report.created} casos nuevos, ${report.skipped} ya existían (sin tocar), ${report.images} imágenes.`);
  if (report.missingFiles.length) console.log('Archivos que no encontré:\n  ' + report.missingFiles.join('\n  '));
}
main().catch((e) => { console.error(e); process.exit(1); });
