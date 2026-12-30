// The bridge between Claude (Cowork / Claude Code) and the proposals in Braindy App: Claude researches with everything
// it has there (Drive, meetings, past proposals) and writes the proposal straight into the app, with the same fields
// and the same method the in-app proposal chat uses.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { FieldValue } from 'firebase-admin/firestore';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { z } from 'zod';
import { bucket } from '../requests.js';
import { db } from '../firebase.js';
import { METHOD } from '../proposalChat/method.js';
import { patchOf, UPDATE_SCHEMA, type Input } from '../proposalChat/patch.js';
import { runTool } from '../proposalChat/tools.js';

const reply = (text: string) => ({ content: [{ type: 'text' as const, text }] });
const fail = (e: unknown) => ({ content: [{ type: 'text' as const, text: `Error: ${(e as Error).message}` }], isError: true });
const run = <A>(fn: (a: A) => Promise<string>) => async (a: A) => { try { return reply(await fn(a)); } catch (e) { return fail(e); } };

const BASE = ['cover', 'diagnosis', 'audit', 'shots', 'goals', 'cases', 'reel', 'credentials', 'nickmark', 'team', 'appfilm', 'anchor', 'levels', 'start', 'app', 'custom', 'capabilities', 'talk'];
const LEVEL_BLOCKS = BASE.map((key) => ({ key, on: !['custom', 'reel', 'app'].includes(key) }));
const BUILD_BLOCKS = LEVEL_BLOCKS.flatMap((b) => (b.key === 'levels' ? [{ key: 'how', on: true }, { key: 'offer', on: true }] : [b]));

// Same defaults as the web «Nueva propuesta» dialog (web/src/proposals/blocks/levels.ts).
function defaultLevels(es: boolean) {
  return {
    currency: 'usd', recommended: 2,
    items: [
      { name: es ? 'Diseño y redes' : 'Design and social', price: 590, credits: 10000, bullets: es
        ? ['Reunión semanal con Nico', 'Tus redes al día', 'Meses 1 a 3: construimos tu marca']
        : ['Weekly meeting with Nico', 'Your social media up to date', 'Months 1 to 3: we build your brand'] },
      { name: es ? 'Web y apps' : 'Web and apps', price: 1190, credits: 20000, bullets: es
        ? ['Todo el nivel 1', 'Tu sitio web al día', 'Una mejora al mes en tu web o app', 'Meses 1 a 3: marca, redes y sitio']
        : ['Everything in level 1', 'Your website up to date', 'One improvement a month to your site or app', 'Months 1 to 3: brand, social and website'] },
      { name: es ? 'Agentes y pauta' : 'Agents and ads', price: 2390, credits: 40000, bullets: es
        ? ['Todo el nivel 2', 'Hasta 2 agentes de IA', 'Pauta en Meta y Google (inversión hasta USD 1.500)', 'Meses 1 a 3: marca, redes y sitio']
        : ['Everything in level 2', 'Up to 2 AI agents', 'Meta and Google ads (spend up to USD 1,500)', 'Months 1 to 3: brand, social and website'] },
    ],
    note: es ? 'Mínimo 3 meses · pago trimestral 10 % menos · cupos limitados' : 'Minimum 3 months · 10% less paying quarterly · limited spots',
  };
}

const FIELDS = Object.entries(UPDATE_SCHEMA.properties as Record<string, { description?: string; enum?: unknown[]; type?: unknown }>)
  .map(([k, v]) => `- ${k}${v.enum ? ` (${v.enum.filter((x) => x !== null).join('|')})` : ''}${v.description ? `: ${v.description}` : ''}`).join('\n');

export function registerProposalTools(server: McpServer, app: string, mode: 'local' | 'remote' = 'remote') {
  const link = (id: string) => `${app}/admin/proposals/${id}`;

  server.registerTool('braindy_proposal_method', {
    title: 'Método de propuestas de NicoMarca',
    description: 'Returns the NicoMarca proposal method (research, slide order, proof, anchor, prices by size, close, checklist) and every field braindy_proposal_save accepts. '
      + 'Read it BEFORE writing a proposal for Braindy App, so it follows the same method as the in-app proposal chat.',
    inputSchema: {},
  }, run(async () => `${METHOD}\n\nFIELDS for braindy_proposal_save → changes:\n${FIELDS}`));

  server.registerTool('braindy_proposals', {
    title: 'Listar propuestas',
    description: 'Lists proposals in Braindy App (id · company · title · status · product), newest first. Optional search by company or title. Also lists success cases with cases: true.',
    inputSchema: {
      search: z.string().optional(),
      cases: z.boolean().optional().describe('true = list the success cases (ids for caseIds) instead, filtered by search/sector'),
      sector: z.string().optional(),
    },
  }, run(async ({ search, cases, sector }) => {
    if (cases) return String((await runTool('_', 'casos', { buscar: search, sector })).content);
    const q = (search ?? '').toLowerCase();
    const s = await db.collection('proposals').orderBy('createdAt', 'desc').limit(100).get();
    const rows = s.docs.filter((d) => !q || `${d.get('title')} ${d.get('prospect.company')}`.toLowerCase().includes(q)).slice(0, 30)
      .map((d) => `${d.id} · ${d.get('prospect.company') ?? '—'} · ${d.get('title')} · ${d.get('status')}${d.get('archived') ? ' · archivada' : ''} · ${d.get('product') ?? (d.get('levels') ? 'bos' : 'build')}`);
    return rows.join('\n') || 'No hay propuestas con ese filtro.';
  }));

  server.registerTool('braindy_proposal_get', {
    title: 'Leer una propuesta',
    description: 'Reads a proposal in Braindy App as JSON (all its fields), to see what is filled and what is missing before completing it.',
    inputSchema: { id: z.string() },
  }, run(async ({ id }) => {
    const d = await db.doc(`proposals/${id}`).get();
    if (!d.exists) throw new Error('No existe esa propuesta.');
    const { createdAt, updatedAt, lastActivity, ...p } = d.data()!;
    void createdAt; void updatedAt; void lastActivity;
    return `${link(id)}\n${JSON.stringify(p, null, 1).slice(0, 30_000)}`;
  }));

  server.registerTool('braindy_proposal_save', {
    title: 'Crear o completar una propuesta',
    description: 'Creates a proposal in Braindy App (no id) or updates one (id), with the same fields as the in-app proposal chat. '
      + 'Read braindy_proposal_method first. Send only what changes. Returns the link to review it in the app. Never sends anything to the client.',
    inputSchema: {
      id: z.string().optional().describe('Proposal id to update; omit to create a new one'),
      product: z.enum(['bos', 'build', 'both']).optional().describe('Only when creating: bos = the three monthly Nico levels, build = Build/ReBuild project by Neuro phases, both = project + BOS. Default bos.'),
      brandId: z.string().optional().describe('Current or returning client: the id of their brand in Braindy (braindy_find_brand). Always pass it then: once sent, the proposal shows in that brand\'s account, and winning it updates that client instead of creating a new one.'),
      changes: z.record(z.string(), z.unknown()).describe('Fields to set (see braindy_proposal_method for the list): company, title, audience, scope, lang, sector, today, insights, target, changes, '
        + 'auditHeadline, auditScores, auditFacts, goals, caseIds, logoIds, prices, credits, currency, levelNames, levelBullets, levelNote, phases, bos, bosMonthly, bosPrices, blocks, notes…'),
    },
  }, run(async ({ id, product, brandId, changes }) => {
    if (brandId && !(await db.doc(`brands/${brandId}`).get()).exists) throw new Error('No existe esa marca en Braindy: búscala con braindy_find_brand.');
    let ref = id ? db.doc(`proposals/${id}`) : null;
    if (!ref) {
      const x = changes as Input;
      const es = x.lang !== 'en';
      const aud = ['new', 'current', 'returning'].includes(String(x.audience)) ? String(x.audience) : 'new';
      const prod = product ?? 'bos';
      const kind = prod === 'bos'
        ? { recommended: 'continuity', levels: defaultLevels(es), blocks: LEVEL_BLOCKS }
        : { recommended: prod === 'both' ? 'transform' : 'launch', blocks: BUILD_BLOCKS, currency: es ? 'cop' : 'usd',
            options: { offer: { kind: aud === 'new' ? 'build' : 'rebuild', phases: { strategy: null, image: null, web: null }, bos: prod === 'both' ? 'intermediate' : null, bosMonthly: null, bosMonths: 6 } } };
      ref = await db.collection('proposals').add({
        title: es ? 'Nueva propuesta' : 'New proposal', status: 'draft', lang: es ? 'es' : 'en', prospect: {}, audience: aud, scope: x.scope === 'group' ? 'group' : 'company',
        product: prod, ...kind, view: 'auto', caseIds: ['del-vecchio', 'cemex'], source: 'claude',
        createdAt: FieldValue.serverTimestamp(), lastActivity: { type: 'created', at: FieldValue.serverTimestamp() },
      });
    }
    const snap = await ref.get();
    if (!snap.exists) throw new Error('No existe esa propuesta.');
    if (snap.get('acceptance')) throw new Error('Esa propuesta ya está firmada: no se cambia.');
    const { patch, changed } = patchOf(snap.data()!, changes as Input);
    if (brandId) { Object.assign(patch, { brandId }, (patch.audience ?? snap.get('audience') ?? 'new') === 'new' ? { audience: 'current' } : {}); changed.push('cliente en la app'); }
    if (Object.keys(patch).length) await ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
    const known = new Set(Object.keys(UPDATE_SCHEMA.properties));
    const ignored = Object.keys(changes).filter((k) => !known.has(k));
    return `${id ? 'Propuesta actualizada' : 'Propuesta creada'}: ${changed.join(', ') || 'sin cambios'}.${ignored.length ? `\nIgnorados (no existen): ${ignored.join(', ')}` : ''}\nid: ${ref.id}\nRevisar: ${link(ref.id)}`;
  }));

  server.registerTool('braindy_proposal_image', {
    title: 'Agregar imagen a una propuesta («Así se ve hoy»)',
    description: 'Adds a real image of the client\'s brand (screenshot of their site, product/packaging photo, social profile) to the proposal\'s «Así se ve hoy» slide (max 8). '
      + 'Give a local file path (local mode), or base64, or an https link. To reorder, re-caption or remove, use braindy_proposal_save with changes.shots. '
      + 'With as: "logo" the image is instead the client\'s logo, shown on a white card on the cover (replaces any earlier logo).',
    inputSchema: {
      id: z.string().describe('Proposal id'),
      caption: z.string().optional().describe('Short caption the client reads, e.g. «Su sitio hoy en el celular»'),
      path: z.string().optional().describe('Local file path (only on Nicolas\'s PC)'),
      name: z.string().optional().describe('File name with extension, with base64 or url'),
      base64: z.string().optional(), url: z.string().optional().describe('https link to download'),
      as: z.enum(['shot', 'logo']).optional().describe('shot (default) or logo: the client\'s logo for the cover'),
    },
  }, run(async ({ id, caption, path, name, base64, url, as }) => {
    const isLogo = as === 'logo';
    const ref = db.doc(`proposals/${id}`);
    const snap = await ref.get();
    if (!snap.exists) throw new Error('No existe esa propuesta.');
    if (!isLogo && (snap.get('shots') ?? []).length >= 8) throw new Error('Ya tiene 8 imágenes: quita alguna con braindy_proposal_save (changes.shots).');
    let buf: Buffer; let file = name ?? '';
    if (path) { if (mode !== 'local') throw new Error('path solo funciona en el conector local; usa base64 o url.'); buf = await readFile(path); file ||= basename(path); }
    else if (base64) buf = Buffer.from(base64, 'base64');
    else if (url && /^https:\/\//.test(url)) { const r = await fetch(url); if (!r.ok) throw new Error(`No pude descargar la imagen (${r.status}).`); buf = Buffer.from(await r.arrayBuffer()); file ||= basename(new URL(url).pathname) || 'imagen.jpg'; }
    else throw new Error('Falta la imagen: path, base64 o url.');
    if (buf.length > 10 * 1024 ** 2) throw new Error('La imagen pesa más de 10 MB.');
    const ext = (file.match(/\.(png|jpe?g|webp|gif|avif)$/i)?.[1] ?? 'jpg').toLowerCase();
    const type = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
    const storagePath = `proposals/${id}/${isLogo ? 'logo' : 'shots'}/${randomUUID().slice(0, 8)}.${ext}`;
    const token = randomUUID();
    await bucket().file(storagePath).save(buf, { contentType: type, metadata: { cacheControl: 'public, max-age=31536000', metadata: { firebaseStorageDownloadTokens: token } } });
    const shot = { url: `https://firebasestorage.googleapis.com/v0/b/${bucket().name}/o/${encodeURIComponent(storagePath)}?alt=media&token=${token}`, path: storagePath, caption: (caption ?? '').slice(0, 160) };
    if (isLogo) {
      await ref.update({ logo: { url: shot.url, path: storagePath }, updatedAt: FieldValue.serverTimestamp() });
      return `Logo del cliente guardado (sale en la portada).\nRevisar: ${link(id)}`;
    }
    await ref.update({ shots: FieldValue.arrayUnion(shot), updatedAt: FieldValue.serverTimestamp() });
    return `Imagen agregada a «Así se ve hoy» (${(snap.get('shots') ?? []).length + 1}/8).\nRevisar: ${link(id)}`;
  }));
}
