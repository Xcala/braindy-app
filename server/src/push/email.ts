// The same alerts, by email, for the members of a brand who have it on (brands/{id}/members/{uid}.emailAlerts, set in
// Team › Edit). Sent from the connected mailbox. It mirrors what pushTo addresses to a person, so alerts meant only for
// NickMark never leave here, and it does not depend on having a device with alerts on. Never throws; never logs
// addresses or text: only counts.
import { db } from '../firebase.js';
import { mailReady, sendWithAttachments } from '../mail/gmail.js';
import type { Lang, PushMsg } from './send.js';

const PUBLIC_BASE = process.env.PUBLIC_BASE_URL ?? 'https://braindy-app-staging.web.app';

/** Subject and plain text of an alert. */
export function alertMail(msg: PushMsg, lang: Lang, base = PUBLIC_BASE) {
  const open = lang === 'en' ? 'Open in Braindy' : 'Ver en Braindy';
  return { subject: msg.title[lang].replace(/\s+/g, ' ').trim(), text: `${msg.body[lang]}\n\n${open}: ${base}${msg.url}\n\nBraindy` };
}

export async function emailAlerts(uids: string[], msg: PushMsg): Promise<number> {
  if (!msg.brandId || !uids.length || !mailReady()) return 0;
  try {
    const brand = await db.doc(`brands/${msg.brandId}`).get();
    // Members of the groups above the brand get its alerts too.
    const chain = [...new Set([msg.brandId, brand.get('groupId'), ...((brand.get('ancestors') as string[] | undefined) ?? [])].filter(Boolean).map(String))];
    const docs = await db.getAll(...chain.flatMap((b) => uids.map((u) => db.doc(`brands/${b}/members/${u}`))));
    const to = [...new Set(docs.filter((d) => d.get('emailAlerts') === true).map((d) => String(d.get('email') ?? '').trim().toLowerCase()).filter((e) => /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(e)))];
    if (!to.length) return 0;
    const lang: Lang = (await db.doc(`brands/${msg.brandId}/settings/notices`).get()).get('lang') === 'en' ? 'en' : 'es';
    const { subject, text } = alertMail(msg, lang);
    // One email each: nobody sees the others' addresses.
    const done = await Promise.all(to.map((e) => sendWithAttachments(e, subject, text, []).then(() => true, () => false)));
    const sent = done.filter(Boolean).length;
    if (sent < to.length) console.warn('alert email failed', JSON.stringify({ kind: msg.kind, failed: to.length - sent }));
    return sent;
  } catch (e) {
    console.warn('alert email failed', msg.kind, String(e).slice(0, 80));
    return 0;
  }
}
