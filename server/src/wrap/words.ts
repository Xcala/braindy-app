// Braindy Wrap: the brand's word of the year (from its own comments) and its working style. Plain counting, no AI.
// Never shows something that could embarrass: negative words are left out, and a style is only named when it clearly fits.

const STOP = new Set(`a al algo algun alguna algunas alguno algunos ante antes aqui asi aun bien cada casi como con cual cuando de del desde
donde dos el ella ellas ellos en entre era es esa ese eso esta estas este esto estos esta están estan fue ha hay la las le les lo los mas me mi
mis mucho muy nada ni no nos o otra otro para pero poco por porque que quien se sea ser si sin sobre solo son su sus tambien te tiene todo
todos tu tus un una unas uno unos y ya yo vez veces hola gracias buenas buen dia dias favor ok listo perfecto creo puede pueden podemos
quiero queremos hacer poner dejar ver va van seria sería así aquí allí ahí también más está esté qué cómo cuándo dónde ahora ahi alli
the a an and or of to in on for with is are be it this that as at by from we you i our your please thanks can could would should will
just also like so not no yes do does make put use same other one two image foto imagen texto pieza version versión cambio cambiar
nico nicolas nicomarca nickmark braindy equipo debe deben deberia debería tiene tienen whatsapp archivo archivos enviado enviados enviadas adjunto adjuntos link enlace mensaje favor revisar`.split(/\s+/));
const NEGATIVE = /^(feo|fea|feos|feas|mal|malo|mala|error|errores|horrible|peor|terrible|nunca|ugly|bad|wrong|worse|never|tarde|atrasad)/;

const norm = (w: string) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const ok = (w: string, own?: Set<string>) => !own?.has(norm(w)) && w.length >= 4 && !STOP.has(norm(w)) && !NEGATIVE.test(norm(w)) && !/\d/.test(w);

/** The word or two-word phrase the brand repeated most in its comments (at least 3 times). */
export function wordOfYear(texts: string[], brandName = ''): { text: string; n: number } | null {
  const own = new Set((brandName.match(/[\p{L}]+/gu) ?? []).map(norm));
  const one = new Map<string, { text: string; n: number }>();
  const two = new Map<string, { text: string; n: number }>();
  const bump = (m: typeof one, key: string, text: string) => { const x = m.get(key); if (x) x.n += 1; else m.set(key, { text, n: 1 }); };
  for (const t of texts) {
    const words = t.replace(/https?:\/\/\S+/g, ' ').match(/[\p{L}]+/gu) ?? [];
    const seen1 = new Set<string>(); const seen2 = new Set<string>();
    words.forEach((w, i) => {
      const lw = w.toLowerCase();
      if (ok(w, own) && !seen1.has(norm(w))) { seen1.add(norm(w)); bump(one, norm(w), lw); }
      const nx = words[i + 1];
      // A short phrase like «más cálido», «más grande», «logo grande»: the second word carries the meaning.
      if (nx && ok(nx, own) && (ok(w, own) || ['mas', 'más', 'more', 'menos', 'less', 'muy'].includes(lw))) {
        const k = `${norm(w)} ${norm(nx)}`;
        if (!seen2.has(k)) { seen2.add(k); bump(two, k, `${lw} ${nx.toLowerCase()}`); }
      }
    });
  }
  const top = (m: typeof one) => [...m.values()].sort((a, b) => b.n - a.n)[0];
  const p = top(two); const w = top(one);
  if (p && p.n >= 3 && (!w || p.n * 2 >= w.n)) return p;
  return w && w.n >= 4 ? w : null;
}

export type Style = { key: 'fast' | 'detail' | 'planner' | 'variety'; value: number };
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)]! : NaN; };

/** One of four styles, none better than another; only when the brand clearly fits one. */
export function styleOf(x: { approveDays: number[]; leadDays: number[]; pinned: number; clientComments: number; requests: number; categories: number }): Style | null {
  const fits: Array<Style & { strength: number }> = [];
  if (x.approveDays.length >= 3) { const m = median(x.approveDays); if (m <= 2) fits.push({ key: 'fast', value: Math.round(m * 10) / 10, strength: 2 / Math.max(m, 0.2) }); }
  if (x.requests >= 4) { const per = x.clientComments / x.requests; if (per >= 3 || x.pinned >= 10) fits.push({ key: 'detail', value: Math.round(per * 10) / 10, strength: per / 3 }); }
  if (x.leadDays.length >= 4) { const m = median(x.leadDays); if (m >= 10) fits.push({ key: 'planner', value: Math.round(m), strength: m / 10 }); }
  if (x.categories >= 4) fits.push({ key: 'variety', value: x.categories, strength: x.categories / 4 });
  const best = fits.sort((a, b) => b.strength - a.strength)[0];
  return best ? { key: best.key, value: best.value } : null;
}
