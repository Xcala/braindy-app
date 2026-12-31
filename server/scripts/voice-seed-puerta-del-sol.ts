// Once, when Braindy › Agents goes live: stores what Marisol already says (agent as of 31 Dec 2026), so the form opens
// filled in. It does not touch ElevenLabs. Never overwrites settings already saved from Braindy.
//   npx tsx server/scripts/voice-seed-puerta-del-sol.ts [--write]
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../src/firebase.js';
import { readSettings } from '../src/voice/prompt.js';

const AGENT = 'agent_2001m7w3sd18ffa9zhcahsp7kje2';
const { settings, missing } = readSettings({
  name: 'Marisol', business: 'Puerta del Sol', website: 'puertadelsol.us', publicPhone: '(408) 440-2748',
  greetingEn: 'Thank you for calling Puerta del Sol, this is Marisol. How can I help you today? ... Si prefiere, también le atiendo en español.',
  greetingEs: 'Gracias por llamar a Puerta del Sol, le habla Marisol. ¿En qué le puedo ayudar?',
  context: `- Authentic Spanish restaurant at 668 Blossom Hill Rd, San Jose, CA 95123 (Blossom Valley). Executive Chef: José Acosta.
- Hours: Monday to Thursday 4:00 PM – 10:00 PM. Friday and Saturday 11:00 AM – 10:00 PM. Sunday 11:00 AM – 9:00 PM.
- Happy Hour: YES, Sunday to Thursday 4:00 PM – 6:00 PM: 20% off house wines and classic Spanish tapas.
- Paellas are cooked to order and take about 30 minutes. There is a vegan and gluten-free vegetable paella.
- The menu marks vegan (VG), vegetarian (VT) and gluten-free (GF) dishes. For allergies, tell the guest to let their server know.
- Delivery and pickup: order online through DoorDash (link on puertadelsol.us).
- Payments: 4% fee on card payments; 20% service charge for parties of 6 or more (mention it when they reserve for 6 or more); a maximum of 2 checks per table.
- Private and corporate events: yes (group dinners, celebrations, private parties).
- Phone of the restaurant: (408) 440-2748. Website: puertadelsol.us`,
});
if (missing.length) throw new Error(`missing ${missing.join()}`);
const ref = db.doc(`voiceAgents/${AGENT}`);
const now = await ref.get();
if (now.get('brandId') !== 'puerta-del-sol') throw new Error('agent not registered for puerta-del-sol');
if (now.get('settings')) { console.log('Already has settings: nothing changed.'); process.exit(); }
if (!process.argv.includes('--write')) { console.log('Dry run: it would store the settings and the number. Add --write.'); process.exit(); }
await ref.set({ settings, phone: { id: 'phnum_3201mb71jvjjft6ahw8n539szf2q', number: '+16692740638' }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
await db.doc('brands/puerta-del-sol').set({ voiceAgent: { agentId: AGENT, active: true, channels: ['web', 'telefono'] } }, { merge: true });
console.log('Stored.');
