// The proposal chat's tools: change the proposal, read a web page, read the files given to it, look up success
// cases and past proposals. Web search is Claude's own server tool (added in route.ts).
import { getStorage } from 'firebase-admin/storage';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import type { Tool } from '../ai.js';
import { pageText, safeUrl } from '../brains/watch.js';
import { patchOf, UPDATE_SCHEMA, type Input } from './patch.js';

const BUCKET = process.env.FILES_BUCKET ?? 'braindy-app-files';
const MAX_PDF = 20 * 1024 ** 2;
const MAX_IMG = 5 * 1024 ** 2;
const IMG = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

export const TOOLS: Tool[] = [
  { name: 'actualizar_propuesta', description: 'Cambia la propuesta (la presentación se actualiza en vivo). Manda solo los campos que cambian.', input_schema: UPDATE_SCHEMA },
  { name: 'leer_web', description: 'Lee el texto visible de una página web pública (la web del cliente, su Instagram público, un artículo). Úsala antes de escribir el diagnóstico.',
    input_schema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } },
  { name: 'archivos', description: 'Lista los archivos de esta propuesta: los que Nico te dio como material (internos) y los que verá el cliente.',
    input_schema: { type: 'object', properties: {} } },
  { name: 'leer_archivo', description: 'Abre un archivo de la propuesta (PDF, imagen o texto) para leerlo o mirarlo.',
    input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'casos', description: 'Busca casos de éxito listos para mostrar, con su resumen. Filtra por sector o palabras.',
    input_schema: { type: 'object', properties: { sector: { type: 'string' }, buscar: { type: 'string' } } } },
  { name: 'propuestas', description: 'Lista propuestas anteriores (empresa, título, estado, sector, precios) para reusar lo que funcionó.',
    input_schema: { type: 'object', properties: { buscar: { type: 'string' } } } },
  { name: 'leer_propuesta', description: 'Lee los textos de otra propuesta por id, para copiar o adaptar partes.',
    input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
];

type Out = { content: unknown; changed?: string[] };
const norm = (s: unknown) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** The content blocks that let Claude read one proposal file (also used for files attached to a message). */
export async function fileBlocks(proposalId: string, fileId: string): Promise<unknown[]> {
  const f = await db.doc(`proposals/${proposalId}/files/${fileId}`).get();
  if (!f.exists || f.get('status') !== 'ready') return [{ type: 'text', text: `No encuentro el archivo ${fileId}.` }];
  const type = String(f.get('contentType') ?? ''), size = Number(f.get('size') ?? 0), title = String(f.get('title') ?? '');
  const label = { type: 'text', text: `Archivo «${title}»:` };
  const read = async () => (await getStorage().bucket(BUCKET).file(f.get('storagePath')).download())[0];
  if (type === 'application/pdf' && size <= MAX_PDF) return [label, { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: (await read()).toString('base64') } }];
  if (IMG.includes(type) && size <= MAX_IMG) return [label, { type: 'image', source: { type: 'base64', media_type: type, data: (await read()).toString('base64') } }];
  if ((type.startsWith('text/') || /\.(md|txt|csv)$/i.test(title)) && size <= 500_000) return [label, { type: 'text', text: (await read()).toString('utf8').slice(0, 40_000) }];
  return [{ type: 'text', text: `«${title}» (${type}) no lo puedo leer: pídele a Nico un PDF, una imagen o el texto.` }];
}

export async function runTool(proposalId: string, name: string, i: Record<string, unknown>): Promise<Out> {
  const ref = db.doc(`proposals/${proposalId}`);
  if (name === 'actualizar_propuesta') {
    const p = (await ref.get()).data() ?? {};
    const { patch, changed } = patchOf(p, i as Input);
    if (!changed.length) return { content: 'Nada para guardar.' };
    await ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
    return { content: `Guardado: ${changed.join(', ')}.`, changed };
  }
  if (name === 'leer_web') {
    const u = await safeUrl(String(i.url ?? ''));
    if (!u) return { content: 'Esa dirección no es una página pública.' };
    let failed = false;
    const text = await pageText(u).catch(() => { failed = true; return null; });
    if (text && text.length > 40) return { content: `Texto de ${u.href}:\n${text.slice(0, 12_000)}` };
    return { content: failed || text === null
      ? `${u.host} no abrió (no responde o no deja leerla). Sigue sin ella: busca la marca con web_search (su Instagram, notas, directorios) y avanza. No le pidas capturas a Nico salvo que no encuentres nada.`
      : `${u.host} casi no trae texto (está hecha con JavaScript). Busca la marca con web_search (su Instagram, notas, directorios) y avanza.` };
  }
  if (name === 'archivos') {
    const s = await ref.collection('files').where('status', '==', 'ready').get();
    return { content: s.empty ? 'No hay archivos.' : s.docs.map((d) => `${d.id} · ${d.get('title')} · ${d.get('contentType')} · ${d.get('internal') ? 'material interno' : 'lo ve el cliente'}`).join('\n') };
  }
  if (name === 'leer_archivo') return { content: await fileBlocks(proposalId, String(i.id ?? '')) };
  if (name === 'casos') {
    const s = await db.collection('cases').where('status', '==', 'ready').where('canShow', '==', true).get();
    const q = norm(i.buscar), sec = String(i.sector ?? '');
    const rows = s.docs.filter((d) => (!sec || d.get('sector') === sec || (d.get('sectors') ?? []).includes(sec))
      && (!q || norm(`${d.get('name')} ${d.get('title')} ${d.get('summary')}`).includes(q)))
      .slice(0, 30).map((d) => `${d.id} · ${d.get('name')} · ${d.get('sector')} · ${d.get('title') ?? ''} — ${String(d.get('summary') ?? '').slice(0, 220)}`);
    return { content: rows.join('\n') || 'Sin casos con ese filtro.' };
  }
  if (name === 'propuestas') {
    const s = await db.collection('proposals').orderBy('createdAt', 'desc').limit(60).get();
    const q = norm(i.buscar);
    const rows = s.docs.filter((d) => d.id !== proposalId && (!q || norm(`${d.get('title')} ${d.get('prospect.company')} ${d.get('sector')}`).includes(q))).slice(0, 25)
      .map((d) => `${d.id} · ${d.get('prospect.company') ?? '—'} · ${d.get('title')} · ${d.get('status')} · ${d.get('sector') ?? ''} · ${(d.get('levels.items') ?? []).map((l: { price?: number }) => l.price).join('/')}`);
    return { content: rows.join('\n') || 'No hay otras propuestas.' };
  }
  if (name === 'leer_propuesta') {
    const d = await db.doc(`proposals/${String(i.id ?? '')}`).get();
    if (!d.exists) return { content: 'No existe esa propuesta.' };
    const p = d.data()!;
    return { content: JSON.stringify({ title: p.title, company: p.prospect?.company, sector: p.sector, lang: p.lang, fromA: p.fromA, toB: p.toB, custom: p.custom, levels: p.levels, caseIds: p.caseIds, blocks: p.blocks, status: p.status }).slice(0, 12_000) };
  }
  return { content: `No conozco la herramienta ${name}.` };
}
