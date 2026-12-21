/** Requests with no requests yet (Plan UX #pedidos-vacio, options A + C): a joke, a sentence to finish and what can be asked. */
export const requestsEmptyEn = {
  're.joke': 'You can hear crickets in here.',
  're.sub': 'NickMark and his 4 Brains are ready, and {brand} hasn’t asked them for anything yet.',
  're.finish': 'This week {brand} needs…',
  're.ph0': 'a video for the launch',
  're.ph1': 'a post for Friday',
  're.ph2': 'a change on the website',
  're.ph3': 'a presentation for a meeting',
  're.ph4': 'an idea to sell more',
  're.go': 'Ask for it',
  're.orPick': 'Or start from here',
};

export const requestsEmptyEs: Record<keyof typeof requestsEmptyEn, string> = {
  're.joke': 'Aquí se oyen grillos.',
  're.sub': 'NicoMarca y sus 4 Brains están listos y {brand} todavía no les ha pedido nada.',
  're.finish': 'Esta semana {brand} necesita…',
  're.ph0': 'un video para el lanzamiento',
  're.ph1': 'un post para el viernes',
  're.ph2': 'un cambio en la página web',
  're.ph3': 'una presentación para una reunión',
  're.ph4': 'una idea para vender más',
  're.go': 'Pedirlo',
  're.orPick': 'O empieza por aquí',
};
