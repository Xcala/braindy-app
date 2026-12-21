// Ad spend receipts: what Meta, Google… charged for the brand's campaigns, one PDF each, so the client's accounting
// has them next to the cuentas. NickMark loads them (from the platform's billing emails); billing people of the brand
// download them. Files live in Storage under brands/{id}/billing/ads/…; the browser only gets a 15-minute signed link.
import { randomUUID } from 'node:crypto';
import type { Hono } from 'hono';
import type { AuthEnv } from '../auth.js';
import { db } from '../firebase.js';
import { pdfUrl } from '../contracts/store.js';
import { audit, now, saveFile } from './store.js';
import { dataFile } from './files.js';

export type AdReceipt = {
  platform: string; date: string; from: string; to: string; amount: number; currency: string;
  ref: string; campaigns: string[]; name: string; size: number; storagePath: string; at: unknown; by: string;
};
export const adReceiptsCol = (b: string) => db.collection(`brands/${b}/adReceipts`);

const ymd = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '')) ? String(v) : '');
const text = (v: unknown, n = 80) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

async function list(b: string) {
  const q = await adReceiptsCol(b).orderBy('date', 'desc').get();
  return q.docs.map((s) => {
    const r = s.data() as AdReceipt;
    return { id: s.id, platform: r.platform, date: r.date, from: r.from, to: r.to, amount: r.amount, currency: r.currency, ref: r.ref, campaigns: r.campaigns ?? [], name: r.name, size: r.size };
  });
}
async function url(b: string, id: string) {
  const r = (await adReceiptsCol(b).doc(id).get()).data() as AdReceipt | undefined;
  return r ? pdfUrl(r.storagePath, r.name) : null;
}

/** Admin: /brands/:brandId/invoicing/ad-receipts. Client: /brands/:brandId/cuentas/ad-receipts. Both routers already
 *  check who calls (admin only / billing people of the brand). */
export function adReceiptRoutes(admin: Hono<AuthEnv>, client: Hono<AuthEnv>) {
  admin.get('/brands/:brandId/invoicing/ad-receipts', async (c) => c.json({ receipts: await list(c.req.param('brandId')) }));
  admin.get('/brands/:brandId/invoicing/ad-receipts/:id', async (c) => {
    const u = await url(c.req.param('brandId'), c.req.param('id'));
    return u ? c.json({ url: u }) : c.json({ error: 'not_found' }, 404);
  });
  admin.post('/brands/:brandId/invoicing/ad-receipts', async (c) => {
    const b = c.req.param('brandId');
    const body = await c.req.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
    const f = dataFile(body.file);
    if (!f || f.type !== 'application/pdf') return c.json({ error: 'file' }, 400);
    const date = ymd(body.date) || new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
    const platform = text(body.platform, 30) || 'Meta';
    const id = randomUUID();
    const storagePath = await saveFile(`brands/${b}/billing/ads/${id}.pdf`, f.bytes, f.type);
    const name = `${text(body.name, 80).replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, ' ') || `Recibo ${platform} ${date}`}.pdf`;
    const r: AdReceipt = {
      platform, date, from: ymd(body.from) || date, to: ymd(body.to) || date, amount: Math.max(0, Math.round(Number(body.amount) || 0)),
      currency: body.currency === 'USD' ? 'USD' : 'COP', ref: text(body.ref, 40),
      campaigns: Array.isArray(body.campaigns) ? body.campaigns.slice(0, 10).map((x) => text(x, 80)).filter(Boolean) : [],
      name, size: f.bytes.length, storagePath, at: now(), by: c.get('user').uid,
    };
    await adReceiptsCol(b).doc(id).set(r);
    await audit('ad_receipt_added', b, c.get('user').uid, { receiptId: id });
    return c.json({ id, name });
  });
  admin.delete('/brands/:brandId/invoicing/ad-receipts/:id', async (c) => {
    const { brandId, id } = c.req.param();
    await adReceiptsCol(brandId).doc(id).delete();
    await audit('ad_receipt_removed', brandId, c.get('user').uid, { receiptId: id });
    return c.json({ ok: true });
  });

  client.get('/brands/:brandId/cuentas/ad-receipts', async (c) => c.json({ receipts: await list(c.req.param('brandId')) }));
  client.get('/brands/:brandId/cuentas/ad-receipts/:id', async (c) => {
    const u = await url(c.req.param('brandId'), c.req.param('id'));
    return u ? c.json({ url: u }) : c.json({ error: 'not_found' }, 404);
  });
}
