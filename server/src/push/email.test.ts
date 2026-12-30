import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertMail, emailAlerts } from './email.js';
import type { PushMsg } from './send.js';

const msg: PushMsg = { kind: 'deliveries', tag: 'r-1', url: '/requests/1?brand=milohas', brandId: 'milohas',
  title: { es: 'Para aprobar · Milohas', en: 'To approve · Milohas' }, body: { es: 'NicoMarca te entregó «Reel».', en: 'NickMark delivered "Reel".' } };
test('the email carries the alert and an absolute link, in the language of the brand', () => {
  const es = alertMail(msg, 'es', 'https://app.braindy.co');
  assert.equal(es.subject, 'Para aprobar · Milohas');
  assert.match(es.text, /«Reel»[\s\S]*Ver en Braindy: https:\/\/app\.braindy\.co\/requests\/1\?brand=milohas/);
  assert.match(alertMail(msg, 'en', 'https://x').text, /Open in Braindy: https:\/\/x\/requests/);
});
test('an alert without a brand (only for NickMark) is never emailed', async () => {
  assert.equal(await emailAlerts(['u1'], { ...msg, brandId: undefined }), 0);
});
