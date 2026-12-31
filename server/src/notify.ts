// Onboarding notices by WhatsApp (design 17, day 0 to 11). Sent with approved templates when Meta is
// configured; otherwise stored with a ready wa.me link so Nicolas sends them from the onboarding screen.
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './firebase.js';
import { normalizePhone, sendTemplate, waMeLink } from './whatsapp.js';

const PUBLIC_BASE = process.env.PUBLIC_BASE_URL ?? 'https://braindy-app-staging.web.app';
export type NoticeKind = 'contract_ready' | 'contract_signed' | 'welcome' | 'brain_ready' | 'session_confirmed' | 'brain_signed' | 'live' | 'due_tomorrow'
  | 'hosting_failed' | 'hosting_pause_soon' | 'hosting_paused' | 'hosting_resumed'
  | 'voice_failed' | 'voice_pause_soon' | 'voice_paused' | 'voice_resumed';

// Template name in Meta → body text (ES / EN) used for the wa.me fallback. {name} = brand, {when} = session (or the request title for due_tomorrow).
const TEMPLATES: Record<NoticeKind, { template: string; path: string; es: string; en: string }> = {
  contract_ready: { template: 'contract_ready', path: '/onboarding', es: '{name}: su contrato con NicoMarca está listo para firmar. Lo firma el representante legal aquí:', en: '{name}: your contract with NickMark is ready to sign. The legal representative signs it here:' },
  contract_signed: { template: 'contract_signed', path: '/onboarding', es: '{name}: el contrato quedó firmado por las dos partes. El PDF está en Mis archivos. Arrancamos:', en: '{name}: the contract is signed by both parties. The PDF is in My files. We start:' },
  welcome: { template: 'onboarding_welcome', path: '/onboarding', es: 'Bienvenidos a Braindy, {name}. Su app está lista. Empiecen el brief aquí (unos 12 minutos):', en: 'Welcome to Braindy, {name}. Your app is ready. Start the brief here (about 12 minutes):' },
  brain_ready: { template: 'brand_brain_ready', path: '/onboarding', es: '{name}: su Brand Brain está listo. NicoMarca lo armó con su brief, con el Researcher. Revísenlo antes de la sesión:', en: '{name}: your Brand Brain is ready. NickMark built it from your brief, with the Researcher. Review it before the session:' },
  session_confirmed: { template: 'session_confirmed', path: '/onboarding', es: '{name}: sesión con Nicolas confirmada para {when}. Traigan preguntas, no tareas.', en: '{name}: session with Nicolas confirmed for {when}. Bring questions, not homework.' },
  brain_signed: { template: 'brand_brain_signed', path: '/brand', es: '{name}: su Brand Brain está firmado por NicoMarca. Su equipo arranca ya.', en: '{name}: your Brand Brain is signed by NickMark. His team starts now.' },
  due_tomorrow: { template: 'request_due_tomorrow', path: '/requests', es: '{name}: mañana se entrega «{when}». Lo puedes seguir aquí:', en: '{name}: "{when}" is due tomorrow. Follow it here:' },
  hosting_failed: { template: 'hosting_payment_failed', path: '/plan', es: '{name}: no pudimos cobrar el hosting de tu sitio web. Revisa tu tarjeta aquí; tu sitio sigue en línea:', en: '{name}: we could not charge your website hosting. Check your card here; your site stays online:' },
  hosting_pause_soon: { template: 'hosting_pause_soon', path: '/plan', es: '{name}: el hosting de tu sitio sigue pendiente. Si no se paga, el sitio se pausa en 8 días. Págalo aquí:', en: '{name}: your site hosting is still unpaid. If it is not paid, the site pauses in 8 days. Pay here:' },
  hosting_paused: { template: 'hosting_site_paused', path: '/plan', es: '{name}: pausamos tu sitio web por el pago pendiente. No se borró nada: vuelve solo en minutos cuando pagues aquí:', en: '{name}: we paused your website for the unpaid hosting. Nothing was deleted: it comes back in minutes once you pay here:' },
  hosting_resumed: { template: 'hosting_site_resumed', path: '/plan', es: '{name}: recibimos tu pago. Tu sitio web está en línea otra vez:', en: '{name}: we got your payment. Your website is online again:' },
  voice_failed: { template: 'voice_payment_failed', path: '/agents', es: '{name}: no pudimos cobrar tu agente de voz. Revisa tu tarjeta aquí; el agente sigue contestando:', en: '{name}: we could not charge your voice agent. Check your card here; the agent keeps answering:' },
  voice_pause_soon: { template: 'voice_pause_soon', path: '/agents', es: '{name}: tu agente de voz sigue pendiente de pago. Si no se paga, deja de contestar en 8 días. Págalo aquí:', en: '{name}: your voice agent is still unpaid. If it is not paid, it stops answering in 8 days. Pay here:' },
  voice_paused: { template: 'voice_agent_paused', path: '/agents', es: '{name}: tu agente de voz dejó de contestar por el pago pendiente. Quita el desvío de tu teléfono o paga aquí para que vuelva solo:', en: '{name}: your voice agent stopped answering because of the unpaid bill. Turn off call forwarding on your phone, or pay here and it comes back on its own:' },
  voice_resumed: { template: 'voice_agent_resumed', path: '/agents', es: '{name}: recibimos tu pago. Tu agente de voz ya contesta otra vez:', en: '{name}: we got your payment. Your voice agent is answering again:' },
  live: { template: 'system_live', path: '/home', es: '{name}: su sistema de marca está vivo. Todo en marca, en un solo lugar:', en: '{name}: your brand system is live. Everything on brand, in one place:' },
};

async function brandPhone(brandId: string) {
  const [s, plan] = await Promise.all([db.doc(`brands/${brandId}/settings/notices`).get(), db.doc(`brands/${brandId}/billing/plan`).get()]);
  const raw = (s.get('whatsapp') as string) || (plan.get('invoiceDetails.whatsapp') as string) || '';
  return { phone: raw ? normalizePhone(raw) : null, lang: (s.get('lang') as 'es' | 'en') ?? 'es' };
}

/** Never throws: a notice must not break the step that triggers it. */
export async function notify(brandId: string, kind: NoticeKind, vars: { when?: string } = {}) {
  try {
    const [{ phone, lang }, brand] = await Promise.all([brandPhone(brandId), db.doc(`brands/${brandId}`).get()]);
    const t = TEMPLATES[kind];
    const name = String(brand.get('name') ?? '');
    const url = `${PUBLIC_BASE}${t.path}`;
    const text = `${t[lang].replace('{name}', name).replace('{when}', vars.when ?? '')} ${kind === 'session_confirmed' || kind === 'brain_signed' ? '' : url}`.trim();
    const res = phone ? await sendTemplate(phone, t.template, lang, [name, ...(vars.when ? [vars.when] : [])]) : { sent: false as const, reason: 'no_number' };
    await db.collection(`brands/${brandId}/notices`).doc().set({
      kind, sent: res.sent, reason: res.sent ? null : res.reason, waUrl: !res.sent && phone ? waMeLink(phone, text) : null, at: FieldValue.serverTimestamp(),
    });
  } catch (e) {
    console.warn('notify failed', kind, String(e));
  }
}
