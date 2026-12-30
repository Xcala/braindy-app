// The proposal is a list of blocks: each one is a section of the page and a slide of the deck.
// Nicolas turns them on or off and drags them into the order this client needs. Cover first, always.

export type BlockKey = 'cover' | 'cases' | 'credentials' | 'reel' | 'diagnosis' | 'team' | 'how' | 'offer' | 'levels' | 'custom' | 'start' | 'app' | 'talk'
  | 'audit' | 'goals' | 'anchor' | 'nickmark' | 'capabilities' | 'shots' | 'appfilm';
export interface BlockItem { key: BlockKey; on: boolean }
/** experience: the link opens the 3D tour on braindy.co/p/<token> (this page stays as the classic version). */
export type ProposalView = 'auto' | 'page' | 'slides' | 'experience';

export const BLOCKS: Record<BlockKey, { es: string; en: string; hint: [string, string] }> = {
  cover: { es: 'Portada', en: 'Cover', hint: ['Nombre del cliente y la promesa', 'Client name and the promise'] },
  cases: { es: 'Casos de su sector', en: 'Cases from their sector', hint: ['Los casos que elegiste arriba', 'The cases you picked above'] },
  credentials: { es: 'Quién lo hace', en: 'Who does it', hint: ['Nicolás, reconocimientos y marcas', 'Nicolas, awards and brands'] },
  reel: { es: 'Videos de casos', en: 'Case films', hint: ['Los videos de trabajos', 'The work films'] },
  diagnosis: { es: 'Lo que vemos', en: 'What we see', hint: ['Hoy y meta del cliente', 'Client today and goal'] },
  team: { es: 'Nico y sus Brains', en: 'Nico and his Brains', hint: ['El equipo', 'The team'] },
  how: { es: 'Cómo trabajamos', en: 'How we work', hint: ['Las tres fases Neuro', 'The three Neuro phases'] },
  offer: { es: 'Tu propuesta (fases)', en: 'Your proposal (phases)', hint: ['Fases y BOS con precio', 'Phases and BOS with price'] },
  levels: { es: 'Niveles', en: 'Levels', hint: ['Tres niveles con precio y créditos', 'Three levels with price and credits'] },
  custom: { es: 'Bloque libre', en: 'Free block', hint: ['Lo propio de este cliente', 'Something just for this client'] },
  start: { es: 'Cómo empezamos', en: 'How we start', hint: ['Los primeros pasos', 'The first steps'] },
  app: { es: 'La app', en: 'The app', hint: ['Recorrido de Braindy App', 'Braindy App tour'] },
  audit: { es: 'Diagnóstico con datos', en: 'Audit with data', hint: ['Puntajes de 0 a 10 y hallazgos', 'Scores 0–10 and findings'] },
  shots: { es: 'Así se ve hoy', en: 'How it looks today', hint: ['Imágenes reales de su marca: web, empaques, redes', 'Real images of their brand: site, packaging, social'] },
  appfilm: { es: 'Video de Braindy App', en: 'Braindy App video', hint: ['«¿Qué puedo hacer con tu app?»: 16:9 en computador, 9:16 en celular', '«What can I do with your app?»: 16:9 on desktop, 9:16 on phone'] },
  goals: { es: 'Metas a 6 meses', en: '6-month goals', hint: ['De hoy a la meta, con números', 'From today to the goal, with numbers'] },
  anchor: { es: 'Lo que invirtieron otras marcas', en: 'What other brands invested', hint: ['El ancla, justo antes del precio', 'The anchor, right before the price'] },
  nickmark: { es: 'Quién es NickMark', en: 'Who NickMark is', hint: ['Reality, Silicon Valley, Level, certificados', 'Reality, Silicon Valley, Level, certificates'] },
  capabilities: { es: 'Todo lo que hacemos', en: 'Everything we do', hint: ['Capacidades, al final', 'Capabilities, at the end'] },
  talk: { es: 'Hablemos', en: 'Let\'s talk', hint: ['Contacto, archivos y aceptar', 'Contact, files and accept'] },
};

/** New proposals follow «Método NicoMarca» (2026-12-11): the client sees himself first, then all the proof, the anchor
 *  right before the price, and the capabilities at the end. */
export const DEFAULT_BLOCKS: BlockItem[] = (['cover', 'diagnosis', 'audit', 'shots', 'goals', 'cases', 'reel', 'credentials', 'nickmark', 'team', 'appfilm', 'anchor', 'levels', 'start', 'app', 'custom', 'capabilities', 'talk'] as BlockKey[])
  .map((key) => ({ key, on: !['custom', 'reel', 'app'].includes(key) }));

/** Build / ReBuild proposals (project by Neuro phases, BOS optional): the same method order, with how we work and the offer instead of levels. */
export const BUILD_BLOCKS: BlockItem[] = DEFAULT_BLOCKS.flatMap((b) => (b.key === 'levels' ? [{ key: 'how', on: true }, { key: 'offer', on: true }] as BlockItem[] : [b]));

/** Proposals saved before blocks existed keep the order they always had. */
export const OFFER_BLOCKS: BlockItem[] = (['cover', 'reel', 'credentials', 'cases', 'diagnosis', 'team', 'how', 'offer', 'custom', 'start', 'app', 'talk'] as BlockKey[])
  .map((key) => ({ key, on: !['cases', 'custom'].includes(key) }));

/** The blocks of a proposal, with any block the catalog gained since it was saved added (off) before «talk». */
export function blocksOf(saved: BlockItem[] | undefined, mode: 'levels' | 'offer'): BlockItem[] {
  const base = saved?.length ? saved.filter((b) => b.key in BLOCKS) : mode === 'levels' ? DEFAULT_BLOCKS : OFFER_BLOCKS;
  const missing = (mode === 'levels' ? DEFAULT_BLOCKS : OFFER_BLOCKS).filter((d) => !base.some((b) => b.key === d.key)).map((d) => ({ ...d, on: false }));
  const out = [...base.filter((b) => b.key !== 'talk'), ...missing, ...base.filter((b) => b.key === 'talk')];
  return out.sort((a, b) => (a.key === 'cover' ? -1 : b.key === 'cover' ? 1 : 0));
}

export const blockName = (k: BlockKey, lang: 'es' | 'en') => BLOCKS[k][lang];
