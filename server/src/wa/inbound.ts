// Incoming WhatsApp messages. A known client number creates a request in its brand (the same createRequest the
// app and the connector use); a follow-up within 15 minutes, or a reply to one of our notices, becomes a comment;
// Approve / Ask for changes buttons decide through the review link. Unknown numbers get no reply and land
// in the admin-only inbox, never in a brand. Never log bodies or phone numbers.
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import { createRequest } from '../requests.js';
import { decideWithLink } from '../review.js';
import { isWaId, sendChoices, sendText } from '../whatsapp.js';
import { brandsOf, contactRef, getContact, type Contact, type Pending } from './contacts.js';
import { agentOn, agentTurn, handOff, remember } from './agent.js';
import { storeMedia, type InMedia } from './media.js';
import { queueWork } from '../autopilot.js';
import { replyWithLoginLink } from '../accessLinks.js';
import { intentOf, isSmallTalk } from './intent.js';
import { titleLine } from '../lib/titleLine.js';

const PUBLIC_BASE = process.env.PUBLIC_BASE_URL ?? 'https://braindy-app-staging.web.app';
const FOLLOW_UP_MS = 15 * 60_000;
const now = () => FieldValue.serverTimestamp();

type MediaPart = { id: string; mime_type?: string; filename?: string; caption?: string };
export type WaMsg = {
  id: string; from: string; from_user_id?: string; type: string; context?: { id?: string };
  text?: { body?: string }; button?: { payload?: string };
  interactive?: { button_reply?: { id?: string }; list_reply?: { id?: string } };
  image?: MediaPart; document?: MediaPart; video?: MediaPart; audio?: MediaPart;
};

const COPY = {
  es: {
    received: (t: string, url: string) => `Recibido. NicoMarca y su equipo ya tienen tu solicitud «${t}».\nSíguela aquí: ${url}`,
    which: 'Recibido. ¿Para qué marca es?',
    askNote: 'Cuéntame en un mensaje qué cambiarías.',
    approved: 'Aprobado. Gracias, NicoMarca ya lo sabe.',
    changes: 'Listo, NicoMarca y su equipo ya tienen tus cambios.',
    used: 'Esa entrega ya tenía una decisión.', expired: 'Ese enlace venció. Pídele a NicoMarca uno nuevo.',
    failed: 'No pude registrarlo. Ábrelo desde el enlace del mensaje.',
    stopped: 'Listo, no te enviaremos más avisos por WhatsApp. Escribe START para volver a activarlos.',
    started: 'Listo, los avisos por WhatsApp están activos de nuevo.',
    offer: '¿Lo convierto en pedido para NicoMarca y su equipo?', yes: 'Sí, créalo', no: 'No todavía', notYet: 'Listo, no lo creo. Si cambias de idea, me dices.',
    added: 'Listo, lo sumé al pedido.', handed: 'Le paso esto a NicoMarca; te escribe él.',
    files: 'Archivos enviados por WhatsApp',
  },
  en: {
    received: (t: string, url: string) => `Got it. NickMark and his team have your request "${t}".\nFollow it here: ${url}`,
    which: 'Got it. Which brand is it for?',
    askNote: 'Tell me in one message what you would change.',
    approved: 'Approved. Thanks, NickMark knows.',
    changes: 'Done, NickMark and his team have your changes.',
    used: 'That delivery already had a decision.', expired: 'That link expired. Ask NickMark for a new one.',
    failed: "I couldn't record it. Open it from the link in the message.",
    stopped: "Done, we won't send you more WhatsApp notices. Write START to turn them back on.",
    started: 'Done, WhatsApp notices are on again.',
    offer: 'Shall I make it a request for NickMark and his team?', yes: 'Yes, create it', no: 'Not yet', notYet: "Ok, I won't create it. Tell me if you change your mind.",
    added: 'Done, I added it to the request.', handed: "I'm passing this to NickMark; he will write to you.",
    files: 'Files sent by WhatsApp',
  },
};

// Abuse guard per number (per instance): at most 30 messages in 10 minutes are processed.
const recent = new Map<string, number[]>();
function tooMany(phone: string) {
  const t = Date.now(); const list = (recent.get(phone) ?? []).filter((x) => t - x < 10 * 60_000);
  list.push(t); recent.set(phone, list);
  return list.length > 30;
}

function partsOf(m: WaMsg): { text: string; media: InMedia[]; choice: string } {
  const media = (['image', 'document', 'video', 'audio'] as const).flatMap((k) => {
    const p = m[k];
    return p?.id ? [{ id: p.id, name: p.filename ?? '', contentType: p.mime_type ?? 'application/octet-stream' }] : [];
  });
  const caption = m.image?.caption ?? m.document?.caption ?? m.video?.caption ?? '';
  return {
    text: String(m.text?.body ?? caption ?? '').trim().slice(0, 4000), media,
    choice: m.button?.payload ?? m.interactive?.button_reply?.id ?? m.interactive?.list_reply?.id ?? '',
  };
}

const firstLine = (t: string) => titleLine(t);

// A contact marked silent (set by hand in waContacts) gets no automatic reply and files nothing: their messages only
// reach NickMark's inbox as a chat (Nicolas, 2026-12-18: Lady talks with him, she is not placing requests).
const silent = async (phone: string) => (await contactRef(phone).get()).get('silent') === true;
const say = async (phone: string, text: string) => { if (!(await silent(phone))) return sendText(phone, text); };
const choose = async (...a: Parameters<typeof sendChoices>) => { if (!(await silent(a[0]))) return sendChoices(...a); };

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** The brand a message names: its full name, its first long word ("Hacienda") or its initials ("CEEA"). */
export function brandNamed(text: string, brands: { id: string; name: string }[]) {
  const t = ` ${fold(text).replace(/[^a-z0-9]+/g, ' ')} `;
  const hits = brands.filter((b) => {
    const words = fold(b.name).split(/[^a-z0-9]+/).filter(Boolean);
    const initials = words.map((w) => w[0]).join('');
    return t.includes(` ${words.join(' ')} `) || (words[0]?.length >= 6 && t.includes(` ${words[0]} `)) || (initials.length >= 3 && t.includes(` ${initials} `));
  });
  return hits.length === 1 ? hits[0] : undefined;
}

/** Unknown numbers, and a known client's chat (`client` set): admin inbox only, never a request until NickMark files it. */
async function toInbox(m: WaMsg, name: string, text: string, media: InMedia[], client?: { uid: string; brandId: string }) {
  await db.doc(`waInbox/${m.id}`).set({
    phone: m.from, name: name.slice(0, 80), text, type: m.type, media: media.map((x) => ({ id: x.id, name: x.name, contentType: x.contentType })),
    status: 'new', at: now(), ...(client ? { kind: 'chat', uid: client.uid, brandId: client.brandId } : {}),
  });
}

async function comment(brandId: string, requestId: string, uid: string, text: string, media: InMedia[]) {
  const files = await storeMedia(brandId, uid, media);
  const ref = db.doc(`brands/${brandId}/requests/${requestId}`);
  await db.batch()
    .set(ref.collection('comments').doc(), { author: uid, text: text || (files.length ? `📎 ${files.map((f) => f.name).join(', ')}` : ''), files, kind: 'comment', source: 'whatsapp', createdAt: now() })
    .update(ref, { updatedAt: now() })
    .commit();
  const r = await ref.get();
  // On free action, a follow-up on finished work (not yet approved) puts the Brains back on it. A "gracias" does not.
  if (!(text && !media.length && isSmallTalk(text)) && r.get('work.state') === 'done' && r.get('status') !== 'approved' && r.get('status') !== 'published') await queueWork(brandId, requestId, 'comment');
  return String(r.get('title') ?? '');
}

async function fileRequest(phone: string, uid: string, brandId: string, p: Pending, lang: 'es' | 'en') {
  const files = await storeMedia(brandId, uid, p.media);
  const text = p.text || COPY[lang].files;
  const r = await createRequest(brandId, uid, { title: firstLine(text), source: 'whatsapp', cards: { product: { text, files } } });
  if ('error' in r) return say(phone, COPY[lang].failed);
  await contactRef(phone).set({ state: null, lastRequest: { brandId, requestId: r.requestId, at: Timestamp.now() } }, { merge: true });
  return say(phone, COPY[lang].received(firstLine(text), `${PUBLIC_BASE}/requests/${r.requestId}`));
}

async function decideByButton(phone: string, token: string, state: 'approved' | 'changes_requested', note: string, lang: 'es' | 'en') {
  const r = await decideWithLink(token, state, note, phone);
  const c = COPY[lang];
  return say(phone, r === 'ok' ? (state === 'approved' ? c.approved : c.changes) : r === 'used' ? c.used : r === 'expired' ? c.expired : c.failed);
}

export async function handleMessage(m: WaMsg, profileName: string) {
  const phone = m.from;
  if (!isWaId(phone) || tooMany(phone)) {
    // The shape of the sender id only (digits masked), never the number: tells a username id from a phone.
    console.warn('whatsapp inbound skipped', JSON.stringify({ type: m.type, from: String(phone ?? '(none)').replace(/\d/g, '9').slice(0, 40), keys: Object.keys(m) }));
    return;
  }
  const contact: Contact | null = await getContact(phone);
  const lang = contact?.lang === 'en' ? 'en' : 'es';
  const { text, media, choice } = partsOf(m);
  await contactRef(phone).set({ lastInboundAt: now() }, { merge: true });

  // Opt-out / opt-in for notices.
  if (/^(stop|baja|parar)$/i.test(text)) { await contactRef(phone).set({ optIn: false }, { merge: true }); return say(phone, COPY[lang].stopped); }
  if (/^(start|alta)$/i.test(text) && contact?.uid) { await contactRef(phone).set({ optIn: true }, { merge: true }); return say(phone, COPY[lang].started); }

  // Review buttons work by the number the link was sent to, even if that number is not linked to a person.
  if (choice.startsWith('ap:')) return decideByButton(phone, choice.slice(3), 'approved', '', lang);
  if (choice.startsWith('ch:')) {
    await contactRef(phone).set({ state: { awaitNote: choice.slice(3) } }, { merge: true });
    return say(phone, COPY[lang].askNote);
  }
  if (contact?.state?.awaitNote && text) {
    await contactRef(phone).set({ state: null }, { merge: true });
    return decideByButton(phone, contact.state.awaitNote, 'changes_requested', text, lang);
  }

  // «Quiero entrar» / «Sign in»: a one-time link to the app, only for a number linked to a client.
  if (await replyWithLoginLink(phone, text, contact?.uid, lang)) return;

  const uid = contact?.uid ?? null;
  const brands = uid ? await brandsOf(uid) : [];
  if (contact?.silent) {
    if (text || media.length) await toInbox(m, profileName, text, media, uid && brands[0] ? { uid, brandId: brands[0].id } : undefined);
    return;
  }
  if (!uid || brands.length === 0) {
    // No automatic reply (Nicolas, 2026-11-07): unknown numbers only land in the inbox and he answers himself.
    await toInbox(m, profileName, text, media);
    return;
  }
  if (!text && media.length === 0 && !choice) return; // stickers, reactions, locations: nothing to file

  // The agent's offer: the person confirms (or not) the request it drafted.
  if (choice === 'rq:yes' || choice === 'rq:no') {
    const offer = contact?.state?.offer;
    if (!offer || !brands.some((b) => b.id === offer.brandId)) return;
    await remember(phone, offer.brandId, [{ role: 'user', content: choice === 'rq:yes' ? COPY[lang].yes : COPY[lang].no }]);
    if (choice === 'rq:no') { await contactRef(phone).set({ state: null }, { merge: true }); return say(phone, COPY[lang].notYet); }
    return fileRequest(phone, uid, offer.brandId, { text: `${offer.title}

${offer.text}`, media: offer.media, at: offer.at }, lang);
  }

  // Brand chosen from the list we sent.
  if (choice.startsWith('br:')) {
    const brandId = choice.slice(3);
    const pending = contact?.state?.pending;
    if (!pending || !brands.some((b) => b.id === brandId)) return;
    return fileRequest(phone, uid, brandId, pending, lang);
  }

  // Reply to one of our notices → comment on that request, silently (an "added to…" echo on every message is noise).
  const replied = m.context?.id ? await db.doc(`waOutbound/${m.context.id}`).get() : null;
  if (replied?.exists && brands.some((b) => b.id === replied.get('brandId'))) {
    await comment(replied.get('brandId'), replied.get('requestId'), uid, text, media);
    return;
  }
  const last = contact?.lastRequest;
  // Pilot brands: the agent talks, answers, offers requests or hands over to NickMark (unless he is talking himself).
  const agentBrand = brands.length === 1 ? brands[0] : (brandNamed(text, brands) ?? brands.find((b) => b.id === last?.brandId) ?? brands[0]);
  const paused = (contact?.agentPausedUntil?.toMillis() ?? 0) > Date.now();
  if (await agentOn(agentBrand.id)) {
    if (!paused) return withAgent(m, phone, uid, agentBrand, text, media, lang, profileName);
    // NickMark is talking with them himself: no request, no comment, only memory (and the files, kept for a later request).
    await remember(phone, agentBrand.id, [{ role: 'user', content: text || `[${media.length} archivo(s)]` }]);
    if (media.length) await keepFiles(phone, agentBrand.id, media);
    return;
  }

  // Follow-up right after a request (more photos, "and make it blue") → comment on it, silently.
  if (last && Date.now() - last.at.toMillis() < FOLLOW_UP_MS && brands.some((b) => b.id === last.brandId)) {
    await comment(last.brandId, last.requestId, uid, text, media);
    return;
  }

  // Several brands: the one the message names, else the one they last asked for. Only a first-time sender gets the list.
  const named = brandNamed(text, brands);
  const usual = brands.find((b) => b.id === last?.brandId);
  // "Hola", "gracias", "¿cómo vas?": conversation, not work. It waits in the admin inbox; NickMark answers or files it.
  const likely = brands.length === 1 ? brands[0] : (named ?? usual ?? brands[0]);
  if ((await intentOf(text, media.length > 0, likely.id)) === 'chat') {
    await toInbox(m, profileName, text, media, { uid, brandId: likely.id });
    return;
  }

  const pending: Pending = { text, media, at: Date.now() };
  if (brands.length === 1) return fileRequest(phone, uid, brands[0].id, pending, lang);
  if (named || usual) return fileRequest(phone, uid, (named ?? usual)!.id, pending, lang);
  await contactRef(phone).set({ state: { pending } }, { merge: true });
  return choose(phone, COPY[lang].which, brands.map((b) => ({ id: `br:${b.id}`, title: b.name })), lang === 'es' ? 'Marcas' : 'Brands');
}

/** Pilot brands: one turn with the agent, then do what it decided. If the agent fails, the old way (inbox) keeps the message. */
async function withAgent(m: WaMsg, phone: string, uid: string, brand: { id: string; name: string }, text: string, media: InMedia[], lang: 'es' | 'en', profileName: string) {
  const c = COPY[lang];
  let out;
  try { out = await agentTurn({ phone, uid, brandId: brand.id, lang, text, files: media.length }); } catch (e) {
    console.warn('whatsapp agent failed', String(e).slice(0, 120));
    return toInbox(m, profileName, text, media, { uid, brandId: brand.id });
  }
  const said = out.kind === 'add' ? out.text || c.added : out.kind === 'handoff' ? out.text || c.handed : out.text;
  await remember(phone, brand.id, [{ role: 'user', content: text || `[${media.length} archivo(s)]` }, ...(said ? [{ role: 'assistant' as const, content: said }] : [])]);
  if (out.kind === 'offer') {
    // Files sent earlier in this conversation (kept on the offer) travel with the request too.
    const prev = (await contactRef(phone).get()).get('state.offer.media') as InMedia[] | undefined;
    await contactRef(phone).set({ state: { offer: { brandId: brand.id, title: out.title, text: out.body, media: [...(prev ?? []), ...media].slice(-10), at: Date.now() } } }, { merge: true });
    if (out.text) await say(phone, out.text);
    return choose(phone, `*${out.title}*
${c.offer}`, [{ id: 'rq:yes', title: c.yes }, { id: 'rq:no', title: c.no }]);
  }
  if (out.kind === 'add') {
    const ok = out.requestId && (await db.doc(`brands/${brand.id}/requests/${out.requestId}`).get()).exists;
    if (ok) await comment(brand.id, out.requestId, uid, out.body, media);
    else await toInbox(m, profileName, text, media, { uid, brandId: brand.id });
    return say(phone, said);
  }
  if (out.kind === 'handoff') {
    await toInbox(m, profileName, text, media, { uid, brandId: brand.id });
    await handOff(phone, brand.id, brand.name, out.reason);
    return say(phone, said);
  }
  // A plain answer; a file sent with it waits in the inbox so it is not lost.
  if (media.length) await keepFiles(phone, brand.id, media);
  if (said) return say(phone, said);
}

/** Files sent in conversation (not yet a request) wait on the contact and travel with the next request the agent offers. */
async function keepFiles(phone: string, brandId: string, media: InMedia[]) {
  const offer = (await contactRef(phone).get()).get('state.offer') as Record<string, unknown> | undefined;
  const kept = [...((offer?.media as InMedia[] | undefined) ?? []), ...media.map((x) => ({ id: x.id, name: x.name, contentType: x.contentType }))].slice(-10);
  await contactRef(phone).set({ state: { offer: { ...(offer ?? { brandId, title: '', text: '', at: Date.now() }), media: kept } } }, { merge: true });
}
