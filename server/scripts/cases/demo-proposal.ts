// LOCAL QA only: a sample law-firm proposal with cases, levels and blocks, plus a tracked link, in the emulators.
//   FIRESTORE_EMULATOR_HOST=… GOOGLE_CLOUD_PROJECT=demo-… npx tsx scripts/cases/demo-proposal.ts
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../../src/firebase.js';

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Emulators only: set FIRESTORE_EMULATOR_HOST.');
const now = FieldValue.serverTimestamp();
await db.doc('proposals/demo-bufete').set({
  title: 'Marca y presencia 2027', status: 'sent', lang: 'es', prospect: { company: 'Bufete Ríos', name: 'Laura Ríos' },
  validUntil: '2027-01-31', sector: 'legal', caseIds: ['namen-vargas', 'ariza-granadillo', 'olea-legal', 'notaria-38', 'quimiolab'],
  fromA: { today: 'Una firma seria con una imagen que no lo dice.', insights: 'Los clientes llegan por referidos; el sitio no convierte.' },
  toB: { target: 'Que la marca se vea como lo que cobran y el sitio traiga consultas.', changes: 'Marca, papelería, sitio y redes.' },
  levels: {
    currency: 'usd', recommended: 2, note: 'Mínimo 3 meses · pago trimestral 10 % menos · cupos limitados',
    items: [
      { name: 'Diseño y redes', price: 590, credits: 10000, bullets: ['Reunión semanal con Nico', 'Tus redes al día', 'Meses 1 a 3: construimos tu marca'] },
      { name: 'Web y apps', price: 1190, credits: 20000, bullets: ['Todo el nivel 1', 'Tu sitio web al día', 'Una mejora al mes en tu web o app'] },
      { name: 'Agentes y pauta', price: 2390, credits: 40000, bullets: ['Todo el nivel 2', 'Hasta 2 agentes de IA', 'Pauta en Meta y Google'] },
    ],
  },
  blocks: ['cover', 'cases', 'credentials', 'diagnosis', 'team', 'levels', 'custom', 'start', 'app', 'talk'].map((key) => ({ key, on: true })),
  custom: { title: 'Lo que haríamos el primer mes', body: 'Auditoría de la marca actual\nNuevo logotipo y papelería\nPerfil de LinkedIn de los socios' },
  view: 'auto', createdAt: now, lastActivity: { type: 'sent', at: now },
});
await db.doc('proposals/demo-bufete/sends/s1').set({ channel: 'link', to: '', token: 'demoBufete01', createdAt: now, opens: 0, seconds: 0, maxSection: 0 });
await db.doc('proposalLinks/demoBufete01').set({ proposalId: 'demo-bufete', sendId: 's1', createdAt: now });
console.log('demo proposal ready: /p/demoBufete01');
