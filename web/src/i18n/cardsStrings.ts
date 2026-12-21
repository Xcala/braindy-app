/** Mi cuenta › Tarjetas (12-21): the brand's saved cards, added in Stripe's own secure field. */
export const cardsEn = {
  'card.nav': 'Cards', 'card.title': 'Your cards', 'card.sub': 'Saved cards to pay your plan, hosting and credits.',
  'card.add': 'Add card', 'card.addTitle': 'New card', 'card.save': 'Save card', 'card.saving': 'Saving…', 'card.cancel': 'Cancel',
  'card.default': 'Main', 'card.makeDefault': 'Make main', 'card.remove': 'Remove', 'card.removeTitle': 'Remove this card?',
  'card.removeBody': 'The {brand} card ending in {last4} will no longer be used for payments.', 'card.expires': 'Expires {date}', 'card.expired': 'Expired',
  'card.empty': 'No cards yet. Add one and your payments go through without typing it again.',
  'card.safe': 'Secured by Stripe. Your card number and CVV go straight to Stripe and never reach Braindy. The CVV is checked once and never stored, by anyone.',
  'card.added': 'Card saved.', 'card.error': 'Something went wrong. Try again.', 'card.loading': 'Loading cards…',
  'card.opening': 'Opening Stripe’s secure page…', 'card.count': '{n} saved',
};

export const cardsEs: Record<keyof typeof cardsEn, string> = {
  'card.nav': 'Tarjetas', 'card.title': 'Tus tarjetas', 'card.sub': 'Tarjetas guardadas para pagar tu plan, el hosting y los créditos.',
  'card.add': 'Agregar tarjeta', 'card.addTitle': 'Nueva tarjeta', 'card.save': 'Guardar tarjeta', 'card.saving': 'Guardando…', 'card.cancel': 'Cancelar',
  'card.default': 'Principal', 'card.makeDefault': 'Hacer principal', 'card.remove': 'Quitar', 'card.removeTitle': '¿Quitar esta tarjeta?',
  'card.removeBody': 'La tarjeta {brand} terminada en {last4} ya no se usará para pagos.', 'card.expires': 'Vence {date}', 'card.expired': 'Vencida',
  'card.empty': 'Aún no tienes tarjetas. Agrega una y tus pagos salen sin volver a escribirla.',
  'card.safe': 'Protegido por Stripe. El número y el CVV van directo a Stripe y nunca llegan a Braindy. El CVV se verifica una vez y no lo guarda nadie.',
  'card.added': 'Tarjeta guardada.', 'card.error': 'Algo salió mal. Intenta de nuevo.', 'card.loading': 'Cargando tarjetas…',
  'card.opening': 'Abriendo la página segura de Stripe…', 'card.count': '{n} guardadas',
};
