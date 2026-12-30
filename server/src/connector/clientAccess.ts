// Who may use the Braindy connector as a client (Nicolas 2026-12-14, «darle acceso a Muvify por MCP»): a person who is a
// member of a brand that NickMark switched on for the connector (brands/{id}.connector.on). Admins keep the full connector.
// A membership on a group reaches its companies, the same as brandAccess. Archived brands and groups themselves never count.
import { FieldValue } from 'firebase-admin/firestore';
import { Hono } from 'hono';
import type { AuthEnv } from '../auth.js';
import { db } from '../firebase.js';
import { brandAccess, type Access } from '../access.js';

export type ClientBrand = { id: string; name: string; access: Access };

const isOn = (b: FirebaseFirestore.DocumentSnapshot) => b.exists && b.get('connector.on') === true && (b.get('status') ?? 'active') === 'active' && b.get('kind') !== 'group';

/** The brands this person may reach from Claude: theirs (or their group's companies) with the connector switched on. */
export async function clientBrands(uid: string): Promise<ClientBrand[]> {
  const user = await db.doc(`users/${uid}`).get();
  const own = ((user.get('brandIds') as string[] | undefined) ?? []).slice(0, 50);
  if (!own.length) return [];
  const docs = await Promise.all(own.map((id) => db.doc(`brands/${id}`).get()));
  const found = new Map<string, FirebaseFirestore.DocumentSnapshot>();
  for (const d of docs) {
    if (!d.exists) continue;
    if (d.get('kind') === 'group') {
      // A group member reaches every company below it.
      const kids = await db.collection('brands').where('ancestors', 'array-contains', d.id).get();
      kids.docs.forEach((k) => found.set(k.id, k));
    } else found.set(d.id, d);
  }
  const out: ClientBrand[] = [];
  for (const b of found.values()) {
    if (!isOn(b)) continue;
    // Membership is checked again the same way the app does (a removed person loses it at once).
    const access = await brandAccess(uid, b.id);
    if (access.member && !access.admin) out.push({ id: b.id, name: String(b.get('name') ?? b.id), access });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** One brand for a client tool call: it must be theirs and switched on; with a single brand the id can be left out. */
export async function clientBrand(uid: string, brandId?: string): Promise<ClientBrand> {
  const list = await clientBrands(uid);
  if (!list.length) throw new Error('Tu cuenta ya no tiene marcas con el conector activo. Escríbele a NicoMarca.');
  if (!brandId) {
    if (list.length === 1) return list[0]!;
    throw new Error(`Tienes varias marcas: ${list.map((b) => `${b.name} (${b.id})`).join(', ')}. Di cuál.`);
  }
  const q = brandId.trim().toLowerCase();
  const hit = list.find((b) => b.id === q || b.name.toLowerCase() === q);
  if (!hit) throw new Error(`No tienes acceso a «${brandId}» desde Claude. Tus marcas: ${list.map((b) => b.name).join(', ')}.`);
  return hit;
}

/** NickMark's switch, per brand. Turning it off disconnects that brand's people at their next call. */
export async function setClientConnector(brandId: string, on: boolean, by: string) {
  const ref = db.doc(`brands/${brandId}`);
  const b = await ref.get();
  if (!b.exists) throw new Error(`No existe la marca "${brandId}".`);
  if (b.get('kind') === 'group') throw new Error('Es un grupo: actívalo en cada empresa del grupo.');
  await db.batch()
    .set(ref, { connector: { on, by, at: FieldValue.serverTimestamp() } }, { merge: true })
    .set(db.collection('audit').doc(), { type: 'client_connector', brandId, on, by, at: FieldValue.serverTimestamp() })
    .commit();
  const members = await ref.collection('members').get();
  return { name: String(b.get('name') ?? brandId), people: members.docs.map((m) => ({ email: String(m.get('email') ?? ''), canApprove: m.get('canApprove') === true || m.get('role') === 'client_owner' })) };
}

/** «Gestionar» in the admin app: see and flip a brand's Claude connector (same switch as braindy_client_connector). */
export const adminClientConnector = new Hono<AuthEnv>();
adminClientConnector.get('/brands/:brandId/connector', async (c) => {
  const { brandId } = c.req.param();
  if (!(await brandAccess(c.get('user').uid, brandId)).admin) return c.json({ error: 'forbidden' }, 403);
  const b = await db.doc(`brands/${brandId}`).get();
  if (!b.exists) return c.json({ error: 'not_found' }, 404);
  return c.json({ on: b.get('connector.on') === true, url: `${process.env.PUBLIC_API_URL ?? 'https://braindy-api-283103160183.us-central1.run.app'}/mcp` });
});
adminClientConnector.post('/brands/:brandId/connector', async (c) => {
  const { brandId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await brandAccess(uid, brandId)).admin) return c.json({ error: 'forbidden' }, 403);
  const body = await c.req.json<{ on?: unknown }>().catch(() => ({} as { on?: unknown }));
  if (typeof body.on !== 'boolean') return c.json({ error: 'invalid' }, 400);
  try { return c.json({ on: body.on, ...(await setClientConnector(brandId, body.on, uid)) }); }
  catch (e) { return c.json({ error: (e as Error).message }, 400); }
});
