import type { Proposal } from '../types';
import { projectTotal, type Offer } from '../offer/catalog';

export type Need = { key: 'contact' | 'phone' | 'price' | 'cases' | 'company' | 'brand'; es: string; en: string; ok: boolean };

/** What a proposal needs before it goes out. Each missing item points to its field in Ajustes. */
export function readiness(p: Proposal): Need[] {
  const offer = (p.options as Record<string, unknown> | undefined)?.offer as Offer | undefined;
  const priced = p.levels ? p.levels.items.some((x) => (x.price ?? 0) > 0) : offer ? projectTotal(offer) > 0 || (!!offer.bos && (offer.bosMonthly ?? 0) > 0) : true;
  return [
    { key: 'company', es: 'Empresa', en: 'Company', ok: !!p.prospect?.company?.trim() },
    ...(p.audience === 'current' ? [{ key: 'brand' as const, es: 'Cliente en la app', en: 'Client in the app', ok: !!(p.brandId || p.convertedBrandId) }] : []),
    { key: 'contact', es: 'Nombre del contacto', en: 'Contact name', ok: !!p.prospect?.name?.trim() },
    { key: 'phone', es: 'Teléfono', en: 'Phone', ok: (p.prospect?.phone ?? '').replace(/\D/g, '').length >= 8 },
    { key: 'price', es: 'Precio', en: 'Price', ok: priced },
    { key: 'cases', es: 'Casos', en: 'Cases', ok: (p.caseIds?.length ?? 0) > 0 },
  ];
}

/** Short and light, as the client reads it: $12M, $850k, US$4.500. */
export function shortMoney(n: number | null | undefined, cur: string, lang: 'es' | 'en') {
  if (!n) return '';
  const loc = lang === 'es' ? 'es-CO' : 'en-US';
  if (cur !== 'cop') return `US$${Math.round(n).toLocaleString(loc)}`;
  return n >= 1e6 ? `$${(n / 1e6).toLocaleString(loc, { maximumFractionDigits: 1 })}M` : `$${Math.round(n / 1e3).toLocaleString(loc)}k`;
}

/** «hace 2 min» / «2 min ago». */
export function ago(seconds: number | undefined | null, lang: 'es' | 'en') {
  if (!seconds) return '';
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  const d = (seconds * 1000 - Date.now()) / 1000;
  const abs = Math.abs(d);
  return abs < 60 ? rtf.format(0, 'minute') : abs < 3600 ? rtf.format(Math.round(d / 60), 'minute') : abs < 86400 ? rtf.format(Math.round(d / 3600), 'hour') : rtf.format(Math.round(d / 86400), 'day');
}
