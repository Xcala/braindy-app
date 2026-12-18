import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { FieldPath } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { db } from '../firebase.js';
import { requireBrand } from './store.js';

const id = z.string().min(1).max(200).regex(/^[^/\\]+$/).refine(v => v !== '.' && v !== '..');
const reply = (value: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(value) }] });
const run = <A>(fn: (a: A) => Promise<unknown>) => async (a: A) => {
  try { return reply(await fn(a)); }
  catch { return { ...reply({ error: 'No se pudo leer el recurso solicitado.' }), isError: true }; }
};
const visible = (d: FirebaseFirestore.DocumentSnapshot, brandId: string) => {
  const path = d.get('storagePath');
  return d.exists && d.get('status') === 'published' && typeof path === 'string'
    && path.startsWith(`brands/${brandId}/`) && !d.get('trashedAt') && !d.get('deletedAt');
};
const metadata = (d: FirebaseFirestore.DocumentSnapshot) => ({
  assetId: d.id, name: d.get('title'), folder: d.get('folder'),
  size: d.get('size'), contentType: d.get('contentType'),
});
const pick = (d: FirebaseFirestore.DocumentSnapshot, keys: string[]) =>
  Object.fromEntries(keys.map(k => [k, d.get(k)]).filter(([, v]) => v !== undefined));

// Registered only in the existing administrator tool set, never clientTools.
export function registerAssetReadTools(server: McpServer) {
  server.registerTool('braindy_brand_identity_get', {
    title: 'Leer identidad visual original',
    description: 'Read the saved brand identity, original logo URLs, colors, typography and voice. No writes.',
    inputSchema: { brandId: id },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, run(async ({ brandId }) => {
    const name = await requireBrand(brandId);
    const [identity, voice, brain, primal] = await db.getAll(...['identity', 'voice', 'brain', 'primal'].map(k => db.doc(`brands/${brandId}/context/${k}`)));
    return { brandId, name,
      identity: pick(identity, ['logos', 'colors', 'typography', 'concept', 'galleryAssets', 'documents']),
      voice: pick(voice, ['essence', 'archetype', 'tonePrinciples', 'howItSounds', 'toneBalance', 'keyLanguage', 'example']),
      strategy: pick(brain, ['position', 'audiences', 'goals', 'avoid', 'competitors']),
      primal: pick(primal, ['creationStory', 'creed', 'icons', 'rituals', 'sacredWords', 'nonBelievers', 'leader']),
    };
  }));
  server.registerTool('braindy_assets_list', {
    title: 'Listar archivos originales',
    description: 'List published brand files, paginated by asset ID. Continue using nextCursor even if a page has no matching files.',
    inputSchema: { brandId: id, cursor: id.optional(), limit: z.number().int().min(1).max(100).optional() },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, run(async ({ brandId, cursor, limit = 50 }) => {
    await requireBrand(brandId);
    let q = db.collection(`brands/${brandId}/assets`).orderBy(FieldPath.documentId()).limit(limit + 1);
    if (cursor) q = q.startAfter(cursor);
    const docs = (await q.get()).docs;
    const page = docs.slice(0, limit);
    return { assets: page.filter(d => visible(d, brandId)).map(metadata), nextCursor: docs.length > limit ? page[page.length - 1].id : null };
  }));
  server.registerTool('braindy_asset_get', {
    title: 'Descargar archivo original',
    description: 'Get a temporary 15-minute signed download URL for a published asset of the specified brand. Do not share the URL outside the authorized task.',
    inputSchema: { brandId: id, assetId: id },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, run(async ({ brandId, assetId }) => {
    await requireBrand(brandId);
    const d = await db.doc(`brands/${brandId}/assets/${assetId}`).get();
    if (!visible(d, brandId)) throw new Error('not found');
    const [url] = await getStorage().bucket(process.env.FILES_BUCKET ?? 'braindy-app-files').file(d.get('storagePath')).getSignedUrl({
      version: 'v4', action: 'read', expires: Date.now() + 15 * 60 * 1000,
    });
    return { ...metadata(d), url, expiresInSeconds: 900 };
  }));
}
