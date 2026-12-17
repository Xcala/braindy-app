// Schedules in Metricool what a client asked to publish (brands/{id}/publishRequests/{requestId}, written by the API in
// socialPublish.ts). A short headless session that may only read the brand settings and create one scheduled post;
// Metricool publishes it at the hour. Then the calendar is refreshed so the post shows up in the app.
import { join } from 'node:path';
import { FieldValue, type Timestamp } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import { HOME, runClaude } from './claudeRun.js';

const METRICOOL = 'mcp__claude_ai_Metricool_Social_Media_Management';
const TOOLS = [`${METRICOOL}__getBrandSettings`, `${METRICOOL}__createScheduledPost`];

type Job = { when: Timestamp | null; networks: string[]; kind: 'feed' | 'story'; caption: string; title: string;
  media: Array<{ url: string; contentType: string; name: string }> };

function prompt(j: Job, blogId: string, brandName: string, brief: string) {
  const when = j.when ? j.when.toDate().toISOString() : null;
  const video = j.media.some((m) => m.contentType.startsWith('video/'));
  return `Programa UNA publicación en Metricool para la marca ${brandName} (blogId ${blogId}). El cliente ya la aprobó en Braindy App.
Solo puedes usar getBrandSettings y createScheduledPost. No cambies ni borres nada más.

1. getBrandSettings: toma el timezone de la marca ${blogId}.
2. Fecha: ${when ? `${when} (UTC). Pásala a la hora local de la marca.` : 'publicar ya: la hora actual de la marca más 10 minutos.'} Si esa hora ya pasó, usa ahora + 10 minutos.
3. createScheduledPost con blogId ${blogId}, date en ISO 8601 con el offset de la marca, e info:
   - providers: ${JSON.stringify(j.networks.map((network) => ({ network })))}
   - media: ${JSON.stringify(j.media.map((m) => m.url))}
   - tipo: ${j.kind === 'story' ? 'STORY en Instagram y Facebook' : video ? 'REEL en Instagram y Facebook' : 'POST'}${j.networks.includes('youtube') ? '; YouTube como short, madeForKids false, título corto' : ''}${j.networks.includes('tiktok') ? '; tiktokData vacío salvo privacyOption PUBLIC_TO_EVERYONE' : ''}.
   - networkData vacío para cada red salvo el tipo (Google: gmbData type photo). autoPublish true, draft false.
   - text: ${j.caption ? `exactamente este texto, sin cambiarlo:\n"""${j.caption}"""` : `escríbelo tú: 1 a 3 frases en la voz de la marca, en el idioma de este pedido, con una llamada clara (reservar, pedir, visitar) y 3 a 5 hashtags. Nada de «el mejor del mundo». Pedido: «${j.title}». Brief: ${brief.slice(0, 1200)}`}${j.kind === 'story' ? '\n   - Si todas las redes son Story, no mandes text.' : ''}
4. Si Metricool da error, corrige lo que diga una vez y reintenta. Nunca crees dos publicaciones.
5. Última línea, exactamente una:
RESULTADO: listo — <fecha y hora local con zona> — <plannerUrl>
RESULTADO: fallo — <motivo corto en español, dicho para el cliente>`;
}

async function runOne(ref: FirebaseFirestore.DocumentReference, brandId: string) {
  const claimed = await db.runTransaction(async (tx) => {
    const d = await tx.get(ref);
    if (d.get('state') !== 'queued') return false;
    tx.update(ref, { state: 'running', startedAt: FieldValue.serverTimestamp() });
    return true;
  });
  if (!claimed) return;
  const [d, brand, r] = await Promise.all([ref.get(), db.doc(`brands/${brandId}`).get(), db.doc(`brands/${brandId}/requests/${ref.id}`).get()]);
  const blogId = String(brand.get('metricoolBrand') ?? '');
  const brief = String(r.get('cards.product.text') ?? '');
  const logFile = join(HOME, `${new Date().toISOString().replace(/[:.]/g, '-')}-publish-${brandId}.log`);
  console.log(`publish: ${brandId}/${ref.id}`);
  const { code, tail } = await runClaude(prompt(d.data() as Job, blogId, String(brand.get('name') ?? brandId), brief), logFile, TOOLS);
  const res = /RESULTADO:\s*(listo|fallo)([^\n]*)/i.exec(tail);
  const ok = code === 0 && res?.[1]?.toLowerCase() === 'listo';
  const parts = (res?.[2] ?? '').replace(/^[\s:—-]+/, '').split(/\s+—\s+/);
  await ref.update({
    state: ok ? 'scheduled' : 'failed', doneAt: FieldValue.serverTimestamp(), log: logFile,
    summary: ok ? parts[0] ?? '' : (res?.[2] ?? 'No se pudo programar.').replace(/^[\s:—-]+/, '').slice(0, 400),
    ...(ok && /^https?:\/\//.test(parts[1] ?? '') ? { plannerUrl: parts[1] } : {}),
  });
  if (ok && !d.get('when')) {
    await db.doc(`brands/${brandId}/requests/${ref.id}`).update({ status: 'published', stage: 'published', publishedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }).catch(() => null);
  }
  if (ok) {
    // The calendar picks the new post up.
    await db.doc(`brands/${brandId}/syncRequests/social`).set({ state: 'queued', at: FieldValue.serverTimestamp(), by: 'worker' });
  }
}

/** Listens for publications to schedule, one at a time. */
export function watchPublish(fail: (e: unknown) => void) {
  let busy = false, again = false;
  const drain = async () => {
    if (busy) { again = true; return; }
    busy = true;
    try {
      do {
        again = false;
        // A small collection: read it whole (no collection-group index needed) and take the queued ones.
        const q = await db.collectionGroup('publishRequests').get();
        for (const d of q.docs.filter((x) => x.get('state') === 'queued')) {
          const brandId = d.ref.parent.parent?.id;
          if (brandId) await runOne(d.ref, brandId).catch((e) => console.error('publish failed', brandId, e));
        }
      } while (again);
    } finally { busy = false; }
  };
  db.collectionGroup('publishRequests').onSnapshot((s) => { if (s.docChanges().some((c) => c.doc.get('state') === 'queued')) void drain(); }, fail);
  console.log('publish: listening');
}
