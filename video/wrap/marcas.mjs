// Braindy Wrap 2026 (aprobado por Nicolas el 3 dic): lo que NickMark escribe a mano por marca.
// Volumen = archivos de 2026 en su Drive (sin cargas masivas; Taxcan y Ms Dyer incluyen 2025), logros y nota de cierre.
// Fuente única: los videos (grabar.mjs) y la escritura en la app (server/scripts/wrap/extras.ts) leen de aquí.
const V = (total, photos = 0, videos = 0, designs = 0, social = 0) => ({ total, photos, videos, designs, social, since: '', who: '', times: 0 });
export const MARCAS = {
  'hacienda-parrilla-bar': { lang: 'en', volume: V(803, 474, 269, 53), wins: [{ n: '×5', label: 'visits to your site since we rebuilt it' }, { n: '3.8★', label: 'on Google (up from 3.2)' }],
    note: 'Hacienda, this year the grill looked as good as it tastes. In 2027 we go for even fuller tables.' },
  'puerta-del-sol': { lang: 'en', volume: V(342, 120, 131, 38), wins: [{ n: '425', label: 'reservations from your website' }, { n: '×6', label: 'visits to your site' }, { n: '91', label: 'members in PDS Rewards' }],
    note: 'Puerta del Sol, reservations from the site and your own rewards club. In 2027 we fill even more tables.' },
  'casa-en-el-aire': { lang: 'en', volume: V(113, 37, 56, 20), wins: [], note: 'Casa en el Aire, a year of work with soul. In 2027 we keep telling what happens at your table.' },
  quimiolab: { lang: 'es', volume: V(3191, 2232, 234, 557), wins: [], note: 'Quimiolab, una marca que ya se reconoce de lejos. En 2027 vamos por más.' },
  sanuteam: { lang: 'es', volume: V(184), wins: [], note: 'Sanuteam, un año construyendo tu sitio y tu marca. En 2027 llegamos a más familias.' },
  milohas: { lang: 'en', volume: V(1835, 1041, 595, 199), wins: [], note: 'Milohas, from the menu to delivery, all with your flavor. In 2027 we go for even more orders.' },
  'revista-level': { lang: 'es', volume: V(3018, 1422, 1244, 167), wins: [], note: 'Level, cada edición mejor contada. En 2027 seguimos haciendo revista juntos.' },
  'grupo-alternativas': { lang: 'es', volume: V(1149, 858, 13, 252), wins: [], note: 'Grupo Alternativas, una marca más clara y más fuerte. En 2027 la llevamos más lejos.' },
  ipark: { lang: 'es', volume: V(854, 514, 53, 237), wins: [], note: 'Muvify, nombre nuevo y marca nueva. 2027 es el año de salir a la calle.' },
  'marco-polo-education': { lang: 'es', volume: V(563, 393, 4, 159), wins: [], note: 'Marco Polo, este año le dimos cara a tu marca. En 2027 la ponemos a viajar.' },
  pequeloop: { lang: 'es', volume: V(548, 372, 3, 168), wins: [], note: 'PequeLoop, tu sitio y tu marca ya están listos. En 2027 vamos por las familias.' },
  equipark: { lang: 'es', volume: V(291, 211, 7, 64), wins: [], note: 'EquiPark, un año ordenando tu marca. En 2027 seguimos construyendo juntos.' },
  'blacky-meals': { lang: 'es', volume: V(581, 394, 77, 97), wins: [], note: 'Blacky Meals, tu marca ya tiene sabor propio. En 2027 vamos por más mesas.' },
  'community-workforce-institut': { lang: 'en', volume: V(215, 152, 0, 51), wins: [], note: 'CWI, a year of building a brand people trust. In 2027 we take it further, together.' },
  'karol-franco': { lang: 'es', volume: V(487, 332, 85, 4), wins: [], note: 'Karol, tu sitio ya cuenta tu historia. En 2027 la contamos todavía mejor.' },
  'mayo-rd': { lang: 'en', volume: V(159, 144, 1, 10), wins: [], note: 'Mayo, a year of work that gets noticed. In 2027 we keep growing together.' },
  legadus: { lang: 'es', volume: V(226, 201, 0, 22), wins: [], note: 'Legadus, una marca con legado desde el primer día. En 2027 la hacemos crecer.' },
  caobos: { lang: 'es', volume: V(361, 223, 6, 18, 31),
  wins: [{ n: '3ª', label: 'web de Caobos con nosotros: 34 páginas internas, en español e inglés' }, { n: '250+', label: 'imágenes en las páginas de tu web' }, { n: '120+', label: 'páginas ajustadas este año: menús, eventos, admisiones' }, { n: '14', label: 'reuniones de trabajo juntos este año' }],
  note: 'Caobos, 12 años juntos y ya vamos en tu tercera web. 530 estudiantes ya agendan en línea. En 2027: REC, Little Koalas y más.' },
  'ms-dyer': { lang: 'en', volume: V(218, 112, 62, 19), wins: [], note: 'Ms Dyer, thank you for trusting me with your brand. In 2027 we make it shine even more.' },
  taxcan: { lang: 'en', volume: V(458, 367, 0, 90), wins: [{ n: '1', label: 'new brand: logo and identity' }], note: 'Taxcan, your brand was born with us. In 2027 we put it to work.' },
};
