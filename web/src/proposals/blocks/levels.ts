// The three «Lo hace Nico» levels. These are the default prices (offer of 2026-12-04, «dos puertas»);
// every proposal carries its own copy, so each client can get a different price, credits or wording.

export interface Level { name: string; price: number | null; credits: number | null; bullets: string[] }
export interface Levels { currency: 'usd' | 'cop'; recommended: 1 | 2 | 3; items: [Level, Level, Level]; note?: string }

export function defaultLevels(lang: 'es' | 'en'): Levels {
  const es = lang === 'es';
  return {
    currency: 'usd', recommended: 2,
    items: [
      { name: es ? 'Diseño y redes' : 'Design and social', price: 590, credits: 10000, bullets: es
        ? ['Reunión semanal con Nico', 'Tus redes al día', 'Meses 1 a 3: construimos tu marca']
        : ['Weekly meeting with Nico', 'Your social media up to date', 'Months 1 to 3: we build your brand'] },
      { name: es ? 'Web y apps' : 'Web and apps', price: 1190, credits: 20000, bullets: es
        ? ['Todo el nivel 1', 'Tu sitio web al día', 'Una mejora al mes en tu web o app', 'Meses 1 a 3: marca, redes y sitio']
        : ['Everything in level 1', 'Your website up to date', 'One improvement a month to your site or app', 'Months 1 to 3: brand, social and website'] },
      { name: es ? 'Agentes y pauta' : 'Agents and ads', price: 2390, credits: 40000, bullets: es
        ? ['Todo el nivel 2', 'Hasta 2 agentes de IA', 'Pauta en Meta y Google (inversión hasta USD 1.500)', 'Meses 1 a 3: marca, redes y sitio']
        : ['Everything in level 2', 'Up to 2 AI agents', 'Meta and Google ads (spend up to USD 1,500)', 'Months 1 to 3: brand, social and website'] },
    ],
    note: es ? 'Mínimo 3 meses · pago trimestral 10 % menos · cupos limitados' : 'Minimum 3 months · 10% less paying quarterly · limited spots',
  };
}

export const levelMoney = (n: number | null | undefined, cur: string, lang: 'es' | 'en') =>
  n == null ? '' : cur === 'cop' ? `$${Math.round(n).toLocaleString('es-CO')}` : `USD ${Math.round(n).toLocaleString(lang === 'es' ? 'es-CO' : 'en-US')}`;
export const credits = (n: number | null | undefined, lang: 'es' | 'en') => (n == null ? '' : n.toLocaleString(lang === 'es' ? 'es-CO' : 'en-US'));
