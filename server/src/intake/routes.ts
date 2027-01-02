// «Un solo enlace» (2027-01-01): the same link that asks for keys (credentialLinks.ts, /k/:token) also takes the website
// and the brand files. Still WRITE-ONLY: the page learns which parts were done and what kind of site was just typed,
// never what the brand has. Everything lands in brands/{b}/context/intake, «Recibidos» and the brand draft.
import { Hono } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import { adminUids, pushTo } from '../push/send.js';
import { logError } from '../guard.js';
import { activeCredentialLink as active } from '../credentialLinks.js';
import { completeReceived, startReceived } from '../shareLinks.js';
import { probeSite } from './siteProbe.js';
import { buildDraft, draftRef } from './draft.js';
import { syncKickoff } from './kickoff.js';

const now = () => FieldValue.serverTimestamp();
const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const intakeRef = (b: string) => db.doc(`brands/${b}/context/intake`);
const BRAND_EXT = /\.(png|svg|jpe?g|webp|gif|pdf|ai|eps|psd|zip|otf|ttf|woff2?|indd|heic|tiff?|docx?|pptx?)$/i;

export const publicIntake = new Hono();

/** Which parts of the link are done. */
publicIntake.get('/k/:token/progress', async (c) => {
  const l = await active(c.req.param('token'));
  if (!l) return c.json({ error: 'not_found' }, 404);
  c.header('Cache-Control', 'no-store');
  const i = await intakeRef(l.brandId).get();
  return c.json({ site: !!i.get('invited.site') || i.get('noSite') === true, brand: Number(i.get('brandFiles') ?? 0) > 0, keys: Number(l.link.get('count') ?? 0) > 0 });
});

/** The client typed their website: what it is built with and where the domain is. */
publicIntake.post('/k/:token/site', async (c) => {
  const l = await active(c.req.param('token'));
  if (!l) return c.json({ error: 'not_found' }, 404);
  const b = await c.req.json<{ url?: unknown; none?: unknown }>().catch(() => ({} as { url?: unknown; none?: unknown }));
  if (b.none === true) { await intakeRef(l.brandId).set({ noSite: true, updatedAt: now() }, { merge: true }); return c.json({ ok: true }); }
  const r = await probeSite(b.url);
  if (!r) return c.json({ error: 'bad_url' }, 400);
  await intakeRef(l.brandId).set({ site: r.site, noSite: false, updatedAt: now() }, { merge: true });
  const { url, domain, reachable, platform, registrar } = r.site;
  return c.json({ site: { url, domain, reachable, platform, registrar } });
});

/** «Ya te invité»: NickMark hears about it and accepts the invitation from his email. */
publicIntake.post('/k/:token/invited', async (c) => {
  const l = await active(c.req.param('token'));
  if (!l) return c.json({ error: 'not_found' }, 404);
  const b = await c.req.json<{ what?: unknown; sender?: unknown }>().catch(() => ({} as { what?: unknown; sender?: unknown }));
  const what = b.what === 'domain' ? 'domain' : b.what === 'site' ? 'site' : null;
  if (!what) return c.json({ error: 'invalid' }, 400);
  await intakeRef(l.brandId).set({ invited: { [what]: true, [`${what}By`]: str(b.sender, 60), [`${what}At`]: now() }, updatedAt: now() }, { merge: true });
  await syncKickoff(l.brandId).catch(() => 0);
  const name = String(l.brand.get('name') ?? '');
  await pushTo(await adminUids(), {
    kind: 'requests', tag: `intake-${what}-${l.brandId}`, url: '/admin/today',
    title: { es: `${name}: te invitaron`, en: `${name}: you were invited` },
    body: { es: what === 'site' ? 'Acepta la invitación a su sitio web en tu correo.' : 'Acepta el acceso a su dominio en tu correo.', en: what === 'site' ? 'Accept the invitation to their website in your email.' : 'Accept the access to their domain in your email.' },
  });
  return c.json({ ok: true });
});

publicIntake.post('/k/:token/files', async (c) => {
  const token = c.req.param('token');
  const l = await active(token);
  if (!l) return c.json({ error: 'not_found' }, 404);
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
  if (!BRAND_EXT.test(str(b.fileName, 200))) return c.json({ error: 'bad_type' }, 400);
  const kind = b.kind === 'logo' ? 'logo' : 'manual';
  const r = await startReceived(l, token, { ...b, subPath: 'Marca' }, { intakeKind: kind });
  return 'error' in r ? c.json(r, r.error === 'too_large' ? 413 : 400) : c.json(r);
});

publicIntake.post('/k/:token/files/:assetId/complete', async (c) => {
  const { token, assetId } = c.req.param();
  const l = await active(token);
  if (!l) return c.json({ error: 'not_found' }, 404);
  const r = await completeReceived(l, token, assetId, 'files');
  if (r !== 'ok') return c.json({ error: r }, r === 'not_found' ? 404 : 409);
  await intakeRef(l.brandId).set({ brandFiles: FieldValue.increment(1), updatedAt: now() }, { merge: true });
  return c.json({ ok: true });
});

/** The page calls this when the site or the files are in, without making anyone wait: the draft gets built and NickMark is told once. */
publicIntake.post('/k/:token/draft', async (c) => {
  const l = await active(c.req.param('token'));
  if (!l) return c.json({ error: 'not_found' }, 404);
  await syncKickoff(l.brandId).catch(() => 0);
  const before = await draftRef(l.brandId).get();
  const draft = await buildDraft(l.brandId).catch((e) => { logError(e, { where: 'intake-draft', brandId: l.brandId }); return null; });
  if (draft && before.get('status') !== 'ready') {
    const name = String(l.brand.get('name') ?? '');
    await pushTo(await adminUids(), {
      kind: 'requests', tag: `brand-draft-${l.brandId}`, url: `/brand?brand=${encodeURIComponent(l.brandId)}`,
      title: { es: `${name}: borrador de marca listo`, en: `${name}: brand draft ready` },
      body: { es: 'Logo, colores, letras y tono. Revísalo y apruébalo.', en: 'Logo, colors, type and tone. Review and approve it.' },
    });
  }
  return c.json({ ok: true });
});
