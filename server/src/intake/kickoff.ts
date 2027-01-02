// The kickoff checklist ticks itself: what the client already handed over (invoice data, logos, accesses) is looked up
// instead of waiting for someone to mark it. It only ever ticks; what a person marked stays as it is.
import { db } from '../firebase.js';
import { now } from '../contracts/store.js';

type Item = { id: string; title: string; week: number; done: boolean; auto?: string; doneAt?: string | null; doneBy?: string | null };
const KINDS: Array<[string, RegExp]> = [
  ['billing', /facturaci[oó]n|\brut\b|billing|invoice/i], ['approvers', /aprueban|approv/i], ['logos', /logo|archivos de marca|brand files/i],
  ['ads', /pauta|business manager|\bads?\b/i], ['social', /redes sociales|social/i], ['site', /sitio|dominio|hosting|website/i],
];
/** What an item asks for, read from its title (the list is edited by hand in each contract). */
export const kindOf = (title: string) => KINDS.find(([, re]) => re.test(title))?.[0] ?? null;

/** What is true today for this brand. */
export async function facts(brandId: string): Promise<Record<string, boolean>> {
  const at = (p: string) => db.doc(`brands/${brandId}/${p}`).get();
  const [profile, identity, intake, brand, accesses] = await Promise.all([
    at('billing/profile'), at('context/identity'), at('context/intake'), db.doc(`brands/${brandId}`).get(), db.collection(`brands/${brandId}/accesses`).get(),
  ]);
  const usable = accesses.docs.filter((d) => d.get('status') !== 'cancelled' && d.get('sharedWithBraindy') !== false);
  const has = (re: RegExp) => usable.some((d) => re.test(`${d.get('group') ?? ''} ${d.get('platform') ?? ''}`));
  const contractId = brand.get('onboarding.contractId') as string | undefined;
  const approvers = contractId ? String((await at(`contracts/${contractId}`)).get('terms')?.['cliente.aprobadores'] ?? '') : '';
  return {
    billing: !!profile.get('legalName') && !!profile.get('taxId'),
    approvers: !!approvers.trim(),
    logos: !!identity.get('logos.primary') || Number(intake.get('brandFiles') ?? 0) > 0,
    social: has(/redes sociales|instagram|facebook|tiktok|linkedin|youtube/i),
    // The site is ready when the client invited NickMark (or sent a key) to whatever they have: site and domain.
    site: has(/p[aá]gina web|wordpress|shopify|webflow|wix|dominio|godaddy|hosting|cloudflare/i) || (!!intake.get('invited.site') && !!intake.get('invited.domain')),
    ads: has(/meta business|google ads|business manager|tiktok ads/i),
  };
}

/** Ticks what is already true. Returns how many it ticked. */
export async function syncKickoff(brandId: string) {
  const ref = db.doc(`brands/${brandId}/context/kickoff`);
  const first = await ref.get();
  if (!((first.get('items') ?? []) as Item[]).some((i) => !i.done)) return 0;
  const f = await facts(brandId);
  return db.runTransaction(async (tx) => {
    const items = ((await tx.get(ref)).get('items') ?? []) as Item[];
    let n = 0;
    for (const it of items) {
      const k = kindOf(it.title);
      if (!it.done && k && f[k]) { Object.assign(it, { done: true, doneAt: new Date().toISOString(), doneBy: 'braindy' }); n++; }
    }
    if (n) tx.update(ref, { items, updatedAt: now() });
    return n;
  });
}
