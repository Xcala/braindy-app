import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buildPrompt, readSettings } from './prompt.js';
import { addUp, monthStart } from './usage.js';
import { httpsUrl } from './settings.js';

const form = { name: 'Marisol', business: 'Puerta del Sol', greetingEn: 'Hello', greetingEs: 'Hola', context: '- Open daily\n- Tapas', purpose: '', website: 'puertadelsol.us', publicPhone: '(408) 440-2748' };

test('settings: cleaned, required fields named, variables removed', () => {
  assert.deepEqual(readSettings(form), { settings: form, missing: [] });
  assert.deepEqual(readSettings({ name: '  ' }).missing, ['name', 'business', 'greetingEn', 'greetingEs', 'context']);
  assert.equal(readSettings({ ...form, context: 'Say {{secret}} now' }).settings.context, 'Say secret now');
  assert.equal(readSettings({ ...form, name: 'x'.repeat(99) }).settings.name.length, 40);
});

test('prompt: carries the brand and keeps the fixed rules', () => {
  const p = buildPrompt(readSettings({ ...form, name: 'Lucía', business: 'Casa en el Aire', website: '', publicPhone: '' }).settings);
  assert.match(p, /You are Lucía, the phone host of Casa en el Aire/);
  assert.doesNotMatch(p, /Puerta|Marisol|puertadelsol|undefined/);
  assert.match(p, /could NOT register it/);
  assert.match(p, /MUST send it in `correo`/);
  assert.equal(p.match(/\{\{/g)?.length, 1); // only the clock
});

test('general agent: its job, no reservations, and it cannot promise actions', () => {
  assert.deepEqual(readSettings(form, 'general').missing, ['purpose']);
  const p = buildPrompt(readSettings({ ...form, purpose: 'Guide new employees' }, 'general').settings, 'general');
  assert.match(p, /Your job: Guide new employees/);
  assert.match(p, /cannot save, send, book or change anything/);
  assert.doesNotMatch(p, /reserva|register it/);
});

test('usage: month on the restaurants clock, only our calls, rounded up', () => {
  assert.equal(monthStart(new Date('2027-01-01T05:00:00Z')).toISOString(), '2026-12-01T08:00:00.000Z');
  assert.equal(monthStart(new Date('2026-07-15T12:00:00Z')).toISOString(), '2026-07-01T07:00:00.000Z');
  assert.equal(monthStart(new Date('2026-11-20T12:00:00Z')).toISOString(), '2026-11-01T07:00:00.000Z');
  const u = addUp([{ source: 'elevenlabs', durationSec: 164, cost: 2553 }, { source: 'elevenlabs', durationSec: 12_000 }, { source: 'dapta', durationSec: 9_000 }], 40);
  assert.deepEqual(u, { calls: 2, minutes: 203, included: 40, extra: 163, credits: 2553 });
});

test('addresses: https only', () => {
  assert.equal(httpsUrl(''), '');
  assert.equal(httpsUrl('https://www.puertadelsol.us/api/form'), 'https://www.puertadelsol.us/api/form');
  for (const bad of ['http://a.com', 'https://localhost/x', 'https://u:p@a.com', 'hola']) assert.equal(httpsUrl(bad), null);
});

test('elevenlabs: sends the text, and fails when the voice or tools change', async () => {
  let agent: any = { conversation_config: { tts: { voice_id: 'v1' }, agent: { prompt: { prompt: 'old', tool_ids: ['b', 'a'] } } } };
  let breakTools = false, key = '';
  const server = createServer((req, res) => {
    let raw = ''; req.on('data', (d) => (raw += d)); req.on('end', () => {
      key = String(req.headers['xi-api-key']);
      if (req.method === 'PATCH') {
        const p = JSON.parse(raw).conversation_config.agent;
        agent.conversation_config.agent.first_message = p.first_message;
        agent.conversation_config.agent.prompt.prompt = p.prompt.prompt;
        if (breakTools) agent.conversation_config.agent.prompt.tool_ids = [];
      }
      res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(agent));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  process.env.ELEVENLABS_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.ELEVENLABS_API_KEY = 'test-key';
  try {
    const { applySettings } = await import(`./elevenlabs.js?test=${Date.now()}`);
    const s = readSettings(form).settings;
    await applySettings('agent_x', s);
    assert.equal(key, 'test-key');
    assert.equal(agent.conversation_config.agent.prompt.prompt, buildPrompt(s));
    breakTools = true;
    await assert.rejects(applySettings('agent_x', s), /not_applied/);
  } finally { server.close(); }
});
