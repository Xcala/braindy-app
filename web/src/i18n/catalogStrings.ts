/** The catalog in "New request" (2026-12-06): everything Braindy makes, with its price in credits. */
export const catalogEn = {
  'cat.open': 'See everything we make', 'cat.openSub': 'Brand, website, web app, social, video and documents, with their price',
  'cat.title': 'What we make', 'cat.back': 'Back', 'cat.credits': '{n} credits',
  'cat.fits': 'you can do it {n} times', 'cat.fitsOne': 'you can do it once', 'cat.short': 'needs a top-up or a Build',
  'cat.rounds': 'Every piece includes the first version and {n} rounds of changes.',
  'cat.big': 'Big pieces (logo, site, web app) usually go as a Build, 12 to 25% cheaper than buying them one by one. NickMark tells you which one fits.',
} as const;
export const catalogEs: Record<keyof typeof catalogEn, string> = {
  'cat.open': 'Ver todo lo que hacemos', 'cat.openSub': 'Marca, sitio web, web app, redes, video y documentos, con su precio',
  'cat.title': 'Lo que hacemos', 'cat.back': 'Volver', 'cat.credits': '{n} créditos',
  'cat.fits': 'te alcanza {n} veces', 'cat.fitsOne': 'te alcanza 1 vez', 'cat.short': 'necesitas recargar o un Build',
  'cat.rounds': 'Cada pieza incluye la primera versión y {n} rondas de ajustes.',
  'cat.big': 'Las piezas grandes (logo, sitio, web app) suelen ir como Build, de 12 a 25 % más barato que comprarlas sueltas. NicoMarca te dice cuál te sirve.',
};
