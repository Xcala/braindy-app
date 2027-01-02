import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';
import { clientErrors, logError, rateLimit } from './guard.js';
import { appCheck, requireUser, type AuthEnv } from './auth.js';
import { db } from './firebase.js';
import { files } from './files.js';
import { fileOps } from './fileOps.js';
import { attachments } from './attachments.js';
import { folderOps } from './folderOps.js';
import { search } from './search.js';
import { allFiles } from './allFiles.js';
import { adminProposals, publicProposals } from './proposals.js';
import { proposalOg } from './proposalOg.js';
import { clientProposals } from './proposalClient.js';
import { adminProposalChat } from './proposalChat/route.js';
import { adminCases } from './cases.js';
import { adminRequests, requests } from './requests.js';
import { requestCancel } from './requestCancel.js';
import { socialPublish } from './socialPublish.js';
import { pautaMedia } from './pautaMedia.js';
import { adjustQuota } from './adjustQuota.js';
import { apCredits } from './apCredits.js';
import { rounds } from './rounds.js';
import { requestAssist } from './requestAssist.js';
import { adminLaunches, launches } from './launches.js';
import { adminCalendar, calendarCallback, meetings } from './meetings.js';
import { adminMail } from './mail/routes.js';
import { booking, publicBooking } from './booking.js';
import { members } from './members.js';
import { accesses } from './accesses.js';
import { adminReview, publicReview, review } from './review.js';
import { pieceLinks, publicPiece } from './pieceLinks.js';
import { adminLinks } from './og.js';
import { sharePreview } from './sharePreview.js';
import { siteEditor } from './siteEditor.js';
import { adminGeo } from './geo.js';
import { adminOnboarding, onboarding } from './onboarding.js';
import { contracts } from './contracts/routes.js';
import { adminContracts } from './contracts/admin.js';
import { adminReports } from './reports.js';
import { adminBilling, billing, stripeWebhook } from './billing.js';
import { cards } from './cards.js';
import { adminSite, brandHosting } from './hostingBrand.js';
import { adminPlan } from './brandPlan.js';
import { hostingCheckout } from './hosting.js';
import { adminBrains, brains, cron } from './brains/routes.js';
import { brainTeach } from './brains/teach.js';
import { adminGranola, granolaWebhook } from './granola.js';
import { whatsappWebhook } from './wa/webhook.js';
import { meWhatsapp } from './wa/contacts.js';
import { adminWhatsapp } from './wa/admin.js';
import { relay } from './wa/relay.js';
import { criterio } from './criterio.js';
import { voiceTools } from './voice/tools.js';
import { voiceCalls, voiceWebhook } from './voice/history.js';
import { voiceSettings } from './voice/settings.js';
import { voiceBilling } from './voice/billing.js';
import { help } from './help/route.js';
import { reminders } from './help/reminders.js';
import { resources } from './resources.js';
import { connectorAuth, oauth } from './connector/oauth.js';
import { mcp } from './connector/http.js';
import { adminAiHealth } from './aiLog.js';
import { adminRelease } from './release.js';
import { adminIdentity } from './connector/identity.js';
import { adminClientConnector } from './connector/clientAccess.js';
import { adminBrandVersions } from './brandVersions.js';
import { publicShare, shareLinks } from './shareLinks.js';
import { publicIntake } from './intake/routes.js';
import { adminDraft } from './intake/draft.js';
import { adminProjects } from './projects/routes.js';
import { credentialLinks, publicCredentials } from './credentialLinks.js';
import { accessLinks, publicAccess } from './accessLinks.js';
import { push } from './push/routes.js';
import { events } from './push/events.js';
import { pageViews } from './pageViews.js';
import { adminInvoicing, invoicing, publicInvoicing } from './invoicing/routes.js';
import { wrap, adminWrap } from './wrap/routes.js';

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim());

const app = new Hono<AuthEnv>();

// The WhatsApp webhook path carries a secret key: mask it in request logs.
app.use('*', logger((s, ...rest) => console.log(s.replace(/(\/webhooks\/whatsapp\/)[^\s?]+/, '$1***'), ...rest)));
app.use('*', secureHeaders({ crossOriginResourcePolicy: 'cross-origin' }));
app.onError((err, c) => {
  logError(err, { method: c.req.method, path: c.req.path });
  return c.json({ error: 'internal' }, 500);
});
app.use('/v1/*', cors({ origin: allowedOrigins, allowHeaders: ['Authorization', 'Content-Type', 'X-Firebase-AppCheck'], allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] }));

// release: the commit this server was built from (set by the GitHub deploy; empty when deployed from a computer).
app.get('/health', (c) => c.json({ ok: true, release: process.env.RELEASE ?? null }));

// Public proposal pages: no login, tracked per send.
// braindy.co books meetings here too (the site's /book page), so the public routes also answer the site.
const siteOrigins = ['https://braindy.co', 'https://www.braindy.co'];
app.use('/public/*', cors({ origin: [...allowedOrigins, ...siteOrigins], allowHeaders: ['Content-Type'], allowMethods: ['GET', 'POST', 'OPTIONS'] }));
// Abuse protection on login-free routes: tokens cannot be brute-forced and tracking cannot be flooded.
app.use('/public/p/:token/accept', rateLimit('accept', 10, 10 * 60_000));
app.use('/public/p/:token/pay', rateLimit('pay', 10, 10 * 60_000));
app.use('/public/r/:token/decision', rateLimit('decision', 20, 10 * 60_000));
app.use('/public/r/:token/enter', rateLimit('review-enter', 20, 10 * 60_000));
app.use('/public/hosting/checkout', rateLimit('hosting-checkout', 20, 10 * 60_000));
app.use('/public/booking/book', rateLimit('web-booking', 5, 60 * 60_000));
// Upload links take files from strangers: a few hundred per sender per hour at most.
app.use('/public/u/:token/files', rateLimit('upload-link', 300, 60 * 60_000));
app.use('/public/access/:token', rateLimit('access', 10, 10 * 60_000));
app.use('/public/k/:token/site', rateLimit('intake-site', 12, 10 * 60_000));
app.use('/public/k/:token/draft', rateLimit('intake-draft', 8, 10 * 60_000));
app.use('/public/k/:token/files', rateLimit('intake-files', 100, 60 * 60_000));
app.use('/public/k/:token/items', rateLimit('credential-link', 10, 10 * 60_000));
app.use('/public/*', rateLimit('public', 120, 60_000));
app.route('/public', clientErrors);
app.route('/public', publicProposals);
app.route('/public', proposalOg);
app.route('/public', publicReview);
app.route('/public', publicPiece);
app.route('/public', publicBooking);
app.route('/public', hostingCheckout);
app.route('/public', publicShare);
app.route('/public', publicCredentials);
app.route('/public', publicIntake);
app.route('/public', publicAccess);
app.route('/public', publicInvoicing);

// Stripe webhook: public, verified by signature (no CORS: server to server).
app.use('/webhooks/*', rateLimit('webhooks', 300, 60_000));
app.route('/webhooks', stripeWebhook);
app.route('/webhooks', granolaWebhook);
app.route('/webhooks', whatsappWebhook);
// AI receptionist: ElevenLabs tools (shared key header) and post-call webhook (HMAC signature).
app.route('/webhooks', voiceTools);
app.route('/webhooks', voiceWebhook);
// Notices for work delivered from Nicolas's PC (Google identity token of an admin).
app.use('/internal/*', rateLimit('internal', 30, 60_000));
app.route('/', relay);
// Google Calendar OAuth return (public, checked by a one-time state).
app.use('/integrations/*', rateLimit('integrations', 30, 60_000));
app.route('/', calendarCallback);
// Scheduled Brain work (Cloud Scheduler, OIDC-verified inside).
app.use('/cron/*', rateLimit('cron', 30, 60_000));
app.route('/cron', cron);
// Firestore writes → alerts on phones and computers (Eventarc, OIDC-verified inside).
app.use('/events/*', rateLimit('events', 600, 60_000));
app.route('/events', events);

// Remote Braindy connector for Claude: OAuth (discovery, registration, authorize, token) and MCP at /mcp (Bearer token, admins only).
app.use('/oauth/*', rateLimit('oauth', 60, 60_000));
app.use('/mcp', rateLimit('mcp', 300, 60_000));
app.route('/', oauth);
app.route('/', mcp);
// Link previews for /assets and /requests/* (Hosting rewrites them here), and their pictures.
app.use('/og-img/*', rateLimit('og-img', 120, 60_000));
app.route('/', sharePreview);

app.use('/v1/*', appCheck);
app.use('/v1/*', requireUser);
app.use('/v1/*', rateLimit('api', 600, 60_000));

/** Who am I, according to the backend. Used to confirm the web ↔ API ↔ Firestore path works. */
app.get('/v1/me', async (c) => {
  const user = c.get('user');
  const snap = await db.doc(`users/${user.uid}`).get();
  return c.json({
    uid: user.uid,
    email: user.email ?? null,
    profile: snap.exists ? snap.data() : null,
  });
});

app.route('/v1', files);
app.route('/v1', meWhatsapp);
app.route('/v1/admin', adminWhatsapp);
app.route('/v1', fileOps);
app.route('/v1', attachments);
app.route('/v1', folderOps);
app.route('/v1', search);
app.route('/v1', allFiles);
app.route('/v1/admin', adminProposals);
app.route('/v1/admin', adminCases);
app.route('/v1/admin', adminProposalChat);
app.route('/v1', requests);
app.route('/v1', requestCancel);
app.route('/v1', socialPublish);
app.route('/v1', pieceLinks);
app.route('/v1', pautaMedia);
app.route('/v1', adjustQuota);
app.route('/v1', apCredits);
app.route('/v1', rounds);
app.use('/v1/brands/:brandId/requests/assist', rateLimit('assist', 20, 60_000));
app.route('/v1', requestAssist);
app.route('/v1', launches);
app.route('/v1', meetings);
app.route('/v1', booking);
app.route('/v1/admin', adminCalendar);
app.route('/v1/admin', adminMail);
app.route('/v1/admin', adminLaunches);
app.route('/v1', members);
app.route('/v1', accessLinks);
app.route('/v1', accesses);
app.route('/v1', review);
app.route('/v1/admin', adminReview);
app.route('/v1/admin', adminLinks);
app.route('/v1', siteEditor);
app.route('/v1', connectorAuth);
app.route('/v1/admin', adminIdentity);
app.route('/v1/admin', adminDraft);
app.route('/v1/admin', adminProjects);
app.route('/v1/admin', adminClientConnector);
app.route('/v1/admin', adminBrandVersions);
app.route('/v1/admin', adminGeo);
app.route('/v1', onboarding);
app.route('/v1', contracts);
app.route('/v1/admin', adminContracts);
app.route('/v1/admin', adminOnboarding);
app.route('/v1/admin', adminReports);
app.route('/v1', billing);
app.route('/v1', cards);
app.route('/v1', brandHosting);
app.route('/v1/admin', adminBilling);
app.route('/v1/admin', adminSite);
app.route('/v1/admin', adminPlan);
app.route('/v1', brains);
app.route('/v1', brainTeach);
app.route('/v1/admin', adminBrains);
app.route('/v1/admin', adminGranola);
app.route('/v1/admin', adminRequests);
app.route('/v1/admin', adminAiHealth);
app.route('/v1/admin', adminRelease);
app.route('/v1', criterio);
app.route('/v1', voiceCalls);
app.route('/v1', voiceSettings);
app.route('/v1', voiceBilling);
app.route('/v1', shareLinks);
app.route('/v1', credentialLinks);
app.use('/v1/help/chat', rateLimit('help', 20, 60_000));
app.route('/v1', help);
app.route('/v1', reminders);
app.route('/v1', resources);
app.route('/v1', push);
app.use('/v1/usage', rateLimit('usage', 30, 60_000));
app.route('/v1', pageViews);
app.route('/v1', invoicing);
app.route('/v1', clientProposals);
app.route('/v1/admin', adminInvoicing);
app.route('/v1', wrap);
app.route('/v1/admin', adminWrap);

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port }, () => console.log(`braindy-api listening on :${port}`));
