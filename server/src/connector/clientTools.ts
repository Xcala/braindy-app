// The Braindy connector for clients (Nicolas 2026-12-14, first brand: Muvify). From their own Claude, a person on a brand
// that NickMark switched on can see their brands and credits, ask for work (same as «Hacer un pedido» in the app, same
// credits), follow their requests, approve or ask for changes if they approve in the app, and find their files.
// Every tool goes through clientBrand (their brands only) and the same section switches and approval rights as the app.
// Never: accesses or passwords, billing, other brands, internal notes, unpublished versions, deliveries.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { db } from '../firebase.js';
import { bucket, canApprove, createRequest, decide } from '../requests.js';
import { COST, costOf, creditsOf } from '../autopilot.js';
import { brandBasics, findFiles, getRequest, listRequests, type Ctx } from '../help/reads.js';
import { clientBrand, clientBrands, setClientConnector, type ClientBrand } from './clientAccess.js';
import { APP } from './tools.js';

const reply = (text: string) => ({ content: [{ type: 'text' as const, text }] });
const fail = (e: unknown) => ({ content: [{ type: 'text' as const, text: `Error: ${(e as Error).message}` }], isError: true });
const run = <A>(fn: (a: A) => Promise<string>) => async (a: A) => { try { return reply(await fn(a)); } catch (e) { return fail(e); } };
const n = (x: number) => x.toLocaleString('es-CO');
const LINK_HOURS = 24;

const BRAND = z.string().optional().describe('Brand id or name. Leave it out when the person has only one brand.');
const ctxOf = (b: ClientBrand): Ctx => ({ brandId: b.id, access: b.access, resultsOn: false, lang: 'es' });
const needs = (b: ClientBrand, s: 'requests' | 'files' | 'brand') => {
  if (!b.access.sections.includes(s)) throw new Error(`En ${b.name} no tienes abierta esa parte de Braindy App. Escríbele a NicoMarca.`);
};

async function creditsLine(brandId: string) {
  const c = await creditsOf(brandId);
  if (!c) return 'Esta marca no trabaja con créditos: NicoMarca confirma cada pedido contigo.';
  return `Te quedan ${n(c.left)} créditos (${n(c.planLeft)} del mes${c.bank ? ` + ${n(c.bank)} comprados` : ''}; usados ${n(c.used)} de ${n(c.limit + c.extra)} este mes).`;
}

/** Download links (valid LINK_HOURS) for the newest version the client can see. */
async function latestFiles(brandId: string, requestId: string) {
  const vers = await db.collection(`brands/${brandId}/requests/${requestId}/versions`).where('published', '==', true).get();
  const v = vers.docs.sort((a, b) => Number(b.get('n')) - Number(a.get('n')))[0];
  if (!v) return '';
  const files = ((v.get('files') as Array<{ name: string; storagePath?: string; url?: string }>) ?? []).slice(0, 10);
  const links = await Promise.all(files.map(async (f) => {
    const url = f.url ?? (f.storagePath ? (await bucket().file(f.storagePath).getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + LINK_HOURS * 3_600_000 }))[0] : null);
    return url ? `- ${f.name}: ${url}` : `- ${f.name}`;
  }));
  return `Versión ${v.id} (id para aprobar o pedir cambios: ${v.id}). Archivos, enlaces válidos ${LINK_HOURS} h:\n${links.join('\n')}`;
}

import { known, type Producer } from '../assignment.js';

export function registerClientTools(server: McpServer, uid: string, producer?: Producer) {
  server.registerTool('braindy_my_brands', {
    title: 'Mis marcas en Braindy',
    description: 'Lists the brands this person can work with from Claude, what they can do in each (ask for work, approve) and the credits left. Call it first.',
    inputSchema: {},
  }, run(async () => {
    const list = await clientBrands(uid);
    const rows = await Promise.all(list.map(async (b) => {
      const approve = await canApprove(uid, b.id);
      const can = [b.access.sections.includes('requests') && 'hacer y seguir pedidos', approve && 'aprobar entregas', b.access.sections.includes('files') && 'buscar archivos'].filter(Boolean).join(', ');
      return `${b.name} (id ${b.id}) · puedes: ${can || 'ver tu marca'}\n  ${await creditsLine(b.id)}`;
    }));
    return `${rows.join('\n')}\n\nTodo lo hace NicoMarca; sus Brains lo aceleran. Ver en la app: ${APP}`;
  }));

  server.registerTool('braindy_credits', {
    title: 'Créditos y precios',
    description: 'Credits left this month and what each kind of request costs. Use it before asking for work so the person knows the cost.',
    inputSchema: { brandId: BRAND },
  }, run(async ({ brandId }) => {
    const b = await clientBrand(uid, brandId);
    return `${b.name}: ${await creditsLine(b.id)}\nPrecios: ajuste del sitio ${COST.site}, diseño o documento ${COST.design}, video ${n(COST.video)}, campaña ${COST.design} por pieza. Después de 3 rondas de cambios, cada ronda extra cuesta créditos.`;
  }));

  server.registerTool('braindy_brand', {
    title: 'Mi marca',
    description: 'The brand\'s positioning, voice, audiences, goals, colors and fonts as loaded in Braindy App. Use it to write a better request.',
    inputSchema: { brandId: BRAND },
  }, run(async ({ brandId }) => {
    const b = await clientBrand(uid, brandId);
    return `${b.name}\n${(await brandBasics(ctxOf(b))).text}`;
  }));

  server.registerTool('braindy_requests', {
    title: 'Mis pedidos',
    description: 'The brand\'s requests, newest activity first. estado: por_aprobar (delivered, waiting for the client), en_produccion, aprobados. buscar: words in the title.',
    inputSchema: { brandId: BRAND, estado: z.enum(['por_aprobar', 'en_produccion', 'aprobados']).optional(), buscar: z.string().max(80).optional() },
  }, run(async ({ brandId, estado, buscar }) => {
    const b = await clientBrand(uid, brandId);
    needs(b, 'requests');
    return `${b.name}\n${(await listRequests(ctxOf(b), estado, buscar)).text}\nAbrir en la app: ${APP}/requests`;
  }));

  server.registerTool('braindy_request', {
    title: 'Ver un pedido',
    description: 'One request in detail: what was asked, the plan, who is working, the latest delivered version with download links, and recent comments.',
    inputSchema: { brandId: BRAND, requestId: z.string().describe('Request id from braindy_requests') },
  }, run(async ({ brandId, requestId }) => {
    const b = await clientBrand(uid, brandId);
    needs(b, 'requests');
    const detail = await getRequest(ctxOf(b), requestId);
    if (detail.text.startsWith('No encontré') || detail.text === 'Id inválido.') return detail.text;
    const files = await latestFiles(b.id, requestId);
    return [detail.text.replace(/^p1 = este pedido\n/, ''), files, `Abrir en la app: ${APP}/requests/${requestId}`].filter(Boolean).join('\n\n');
  }));

  server.registerTool('braindy_new_request', {
    title: 'Hacer un pedido',
    description: 'Asks NicoMarca for new work, exactly like «Hacer un pedido» in Braindy App, and uses the brand\'s credits. '
      + 'Before calling it: write the request with the person (what, for whom, goal, what goes inside, format, date), show them the text and the credit cost '
      + '(braindy_credits), and call it only after they say yes. One request per piece of work.',
    inputSchema: {
      brandId: BRAND,
      text: z.string().min(10).max(4000).describe('The full request in Spanish, like a clear WhatsApp message: what, for whom, goal, contents, format, deadline'),
      title: z.string().max(120).optional().describe('Short title, e.g. "Post Muvify ZER para LinkedIn"'),
      dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('YYYY-MM-DD, if there is a deadline'),
      links: z.array(z.string().url()).max(10).optional().describe('https links to references or files (Drive, WeTransfer, a site)'),
    },
  }, run(async ({ brandId, text, title, dueDate, links }) => {
    const b = await clientBrand(uid, brandId);
    needs(b, 'requests');
    const out = await createRequest(b.id, uid, {
      title: title ?? text.split('\n')[0]!.slice(0, 80), dueDate: dueDate ?? '', source: known(producer), language: 'Español',
      cards: { product: { text, links: links ?? [] } },
    }, known(producer));
    if ('error' in out) {
      if (out.error === 'quota') throw new Error('Ya se usaron los ajustes del sitio de este mes. Recarga créditos en la app o espera al próximo mes.');
      if (out.error === 'invalid_category') throw new Error('No entendí qué tipo de trabajo es. Di si es diseño, video, sitio web, redes, campaña o investigación.');
      throw new Error(out.error);
    }
    const req = await db.doc(`brands/${b.id}/requests/${out.requestId}`).get();
    const paid = Number(req.get('apCredits')) || 0;
    const cost = paid ? `Usó ${n(paid)} créditos.` : `Cuesta unos ${n(costOf(req))} créditos; NicoMarca lo confirma.`;
    return `Pedido creado en ${b.name}: «${req.get('title')}» (id ${out.requestId}).\n${cost} ${await creditsLine(b.id)}\n`
      + `NicoMarca y sus Brains ya lo tienen. Te avisamos cuando haya algo para revisar.\nVer: ${APP}/requests/${out.requestId}`;
  }));

  server.registerTool('braindy_decide', {
    title: 'Aprobar o pedir cambios',
    description: 'Approves a delivered version or asks for changes, the same as the buttons in Braindy App. Only for people who approve in the app. '
      + 'Call it only when the person clearly says to approve, or tells you the changes; for changes, write them in note, one per line. '
      + 'Without versionId it acts on the newest delivered version.',
    inputSchema: {
      brandId: BRAND,
      requestId: z.string(),
      decision: z.enum(['approve', 'changes']),
      note: z.string().max(2000).optional().describe('Required for changes: what to change, one point per line'),
      versionId: z.string().optional().describe('e.g. "v2"; default: the newest delivered version'),
    },
  }, run(async ({ brandId, requestId, decision, note, versionId }) => {
    const b = await clientBrand(uid, brandId);
    needs(b, 'requests');
    if (!(await canApprove(uid, b.id))) throw new Error(`En ${b.name} tu usuario no aprueba entregas. Pídele a quien aprueba o a NicoMarca.`);
    let vid = versionId;
    if (!vid) {
      const vers = await db.collection(`brands/${b.id}/requests/${requestId}/versions`).where('published', '==', true).get();
      vid = vers.docs.sort((x, y) => Number(y.get('n')) - Number(x.get('n')))[0]?.id;
      if (!vid) throw new Error('Ese pedido aún no tiene entregas para revisar.');
    }
    const r = await decide(b.id, requestId, vid, uid, decision === 'approve' ? 'approved' : 'changes_requested', (note ?? '').trim());
    if (r === 'not_found') throw new Error('No encontré esa versión entregada en este pedido.');
    if (r === 'note_required') throw new Error('Para pedir cambios, dime qué cambiar.');
    return decision === 'approve'
      ? `Aprobado ${vid}. Queda en Archivos de ${b.name}.`
      : `Cambios enviados sobre ${vid}. NicoMarca los toma. (Las 3 primeras rondas están incluidas; desde la cuarta cada ronda usa créditos.)`;
  }));

  server.registerTool('braindy_files', {
    title: 'Buscar archivos',
    description: 'Finds the brand\'s files (logos, manuals, approved pieces) by words in the name, folder or what the file shows.',
    inputSchema: { brandId: BRAND, buscar: z.string().min(2).max(80) },
  }, run(async ({ brandId, buscar }) => {
    const b = await clientBrand(uid, brandId);
    needs(b, 'files');
    return `${b.name}\n${(await findFiles(ctxOf(b), buscar)).text}\nAbrir Archivos: ${APP}/files`;
  }));
}

/** Admin only (registered in tools.ts): NickMark's switch to let a brand's people use the connector from their Claude. */
export function registerClientSwitch(server: McpServer, by: string) {
  server.registerTool('braindy_client_connector', {
    title: 'Dar o quitar a una marca el conector de Claude',
    description: 'Switches the Braindy connector on or off for a client brand: its people can then connect their own Claude (claude.ai › Conectores) '
      + 'with their Braindy login and ask for work, follow requests, approve and find files, using the brand\'s credits. Off disconnects them at once. '
      + 'Use when Nicolas says "dale acceso por MCP a X", "activa el conector para X", "quítale el MCP a X".',
    inputSchema: { brandId: z.string(), on: z.boolean() },
  }, run(async ({ brandId, on }) => {
    const r = await setClientConnector(brandId, on, by);
    const people = r.people.map((p) => `${p.email}${p.canApprove ? ' (aprueba)' : ''}`).join(', ') || 'nadie todavía';
    return on
      ? `${r.name}: conector de Claude activado. Pueden conectarse: ${people}.\nURL para Claude: ${process.env.PUBLIC_API_URL ?? 'https://braindy-api-283103160183.us-central1.run.app'}/mcp`
      : `${r.name}: conector de Claude apagado. Sus personas quedan desconectadas desde su próxima llamada.`;
  }));
}
