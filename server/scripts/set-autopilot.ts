// Free action ("autopilot", carta blanca) for one brand: its requests go straight to work without NickMark's approval
// and the worker on Nicolas's PC publishes them (see src/autopilot.ts). Reads first; --dry-run only shows the change.
// Credits: plan=inicio|pro|equipo (10,000 / 20,000 / 30,000 a month), credits=<n> (by hand, wins over the plan),
// refill=<n> (extra credits this month only), plan=none (no limit).
// Usage: npx tsx scripts/set-autopilot.ts <brandId> [<defaultFolder>] [web=<folder>] [plan=pro] [credits=n] [refill=n] [--no-publish] [--off] [--dry-run]
import { db } from '../src/firebase.js';
import { AUTOPILOT_PLANS, creditsOf } from '../src/autopilot.js';
import { monthOf } from '../src/usage.js';

const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const [brandId, folder] = args.filter((a) => !a.startsWith('--') && !a.includes('='));
if (!brandId) { console.error('Usage: set-autopilot <brandId> <defaultFolder> [web=<folder>] [--no-publish] [--off] [--dry-run]'); process.exit(1); }
const ref = db.doc(`brands/${brandId}`);
const brand = await ref.get();
if (!brand.exists) { console.error(`No existe la marca ${brandId}`); process.exit(1); }
console.log('Antes:', JSON.stringify(brand.get('autopilot') ?? null));
const off = args.includes('--off');
if (!off && !folder && !brand.get('autopilot.workspaces.default')) { console.error('Falta la carpeta de trabajo (defaultFolder).'); process.exit(1); }
const workspaces: Record<string, string> = { ...((brand.get('autopilot.workspaces') as Record<string, string>) ?? {}) };
if (folder) workspaces.default = folder;
const kv = Object.fromEntries(args.filter((x) => x.includes('=') && !x.startsWith('--')).map((a) => a.split('=') as [string, string]));
const { plan, credits, refill, ...folders } = kv;
for (const [k, v] of Object.entries(folders)) if (k && v) workspaces[k] = v;
if (plan && plan !== 'none' && !(plan in AUTOPILOT_PLANS)) { console.error(`Plan desconocido: ${plan} (inicio, pro, equipo o none)`); process.exit(1); }
const prev = (brand.get('autopilot') ?? {}) as Record<string, unknown>;
const next: Record<string, unknown> = { ...prev, on: !off, publish: !off && !args.includes('--no-publish'), workspaces };
if (plan) next.plan = plan === 'none' ? null : plan;
if (credits) next.credits = Number(credits);
if (refill) next.extra = { ...((prev.extra as Record<string, number>) ?? {}), [monthOf()]: Number(refill) };
console.log('Después:', JSON.stringify(next));
if (!dry) {
  await ref.set({ autopilot: next }, { merge: true });
  await db.collection('audit').add({ type: 'autopilot_set', brandId, autopilot: next, by: 'NicoMarca', at: new Date() });
  console.log(`Listo: ${brand.get('name')} ${off ? 'sin' : 'con'} acción libre.`);
  console.log('Créditos este mes:', JSON.stringify(await creditsOf(brandId)));
} else console.log('DRY RUN: no se escribió nada.');
process.exit(0);
