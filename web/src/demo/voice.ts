// Demo build only: the voice agent of the made-up brand (Agents).
const at = (days: number, h: number) => { const d = new Date(); d.setDate(d.getDate() - days); d.setHours(h, 12, 0, 0); return d.getTime(); };
const month = (back: number) => { const d = new Date(); d.setDate(15); d.setMonth(d.getMonth() - back); return d.toISOString().slice(0, 7); };
const CALLS = [
  { id: 'demo1', startedAt: at(0, 10), durationSec: 96, from: '+14085550142', channel: 'telefono', source: 'demo', title: 'Reserva para cuatro el sábado', summary: 'Ana pidió mesa para cuatro el sábado a las 10:30. Quedó registrada la solicitud.',
    transcript: [{ role: 'agent', text: 'Gracias por llamar a Aurora Café, le habla Lucía. ¿En qué le puedo ayudar?', at: 0 }, { role: 'user', text: 'Hola, quiero una mesa para cuatro el sábado a las diez y media.', at: 6 }, { role: 'agent', text: 'Con gusto. ¿A nombre de quién?', at: 12 }] },
  { id: 'demo2', startedAt: at(1, 16), durationSec: 41, from: '+14085550177', channel: 'telefono', source: 'demo', title: 'Pregunta por horario', summary: 'Preguntó hasta qué hora abren el domingo.',
    transcript: [{ role: 'agent', text: 'Gracias por llamar a Aurora Café, le habla Lucía.', at: 0 }, { role: 'user', text: '¿Hasta qué hora abren el domingo?', at: 5 }, { role: 'agent', text: 'El domingo abrimos hasta las cuatro de la tarde.', at: 8 }] },
];

export function demoVoice(p: string): [unknown, number?] {
  const id = p.match(/\/calls\/([^/]+)$/)?.[1];
  if (id) { const c = CALLS.find((x) => x.id === id); return c ? [c] : [{ error: 'not_found' }, 404]; }
  if (p.endsWith('/calls')) return [{ calls: CALLS.map(({ transcript: _t, ...c }) => c) }];
  if (!p.endsWith('/voice')) return [{ error: 'not_found' }, 404];
  return [{ canEdit: false, plan: { status: 'active', cur: 'usd', price: 35, included: 40, extra: 0.5, canPay: true },
    agents: [{ id: 'demo', kind: 'reservas', name: 'Lucía', purpose: '', active: true, phone: '+14085550100', calls: 14, minutes: 22 },
      { id: 'demo-onboarding', kind: 'general', name: 'Mateo', purpose: 'Acompaña a los baristas nuevos en su primera semana.', active: true, phone: null, calls: 5, minutes: 9 }],
    usage: [{ month: month(0), calls: 19, minutes: 31, included: 40, extra: 0 }, { month: month(1), calls: 26, minutes: 44, included: 40, extra: 4 }] }];
}
