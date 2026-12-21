// Demo build only: the assistant answers with ready-made replies (no AI is called).
export function demoReply(q: string) {
  const t = q.toLowerCase();
  if (/aprob|pendiente|approve/.test(t)) return 'Tienes **1 pieza por aprobar**: «Lanzamiento cold brew de panela» (versión 2, estilo lujo). Ábrela en Pedidos y toca **Aprobar** o **Pedir cambios**.';
  if (/pedidos|cómo van|como van|request/.test(t)) return 'Van **3 pedidos abiertos**: el cold brew espera tu aprobación, el carrusel del brunch está en diseño y la historia del horario de diciembre está en investigación.';
  if (/resultado|seguidor|venta|pauta|anuncio/.test(t)) return 'Instagram creció a **3.850 seguidores** y la pauta del cold brew lleva **186 pedidos**. Lo ves completo en **Resultados**.';
  if (/post|instagram|pieza|diseñ|haz|crea|necesito/.test(t)) return 'Listo. Toca **Pedir**, cuéntame qué quieres y para cuándo, y NicoMarca con sus Brains se ponen en eso. En tu cuenta real llega en horas.';
  return 'Esta es una **demo** de Braindy con una marca inventada, Aurora Café. Pregúntame por tus pedidos, lo que tienes por aprobar o tus resultados. En tu cuenta real te respondo sobre tu marca.';
}
