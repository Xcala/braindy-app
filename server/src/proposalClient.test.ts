import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkedBrandId, shownToClient } from './proposalClient.js';

const snap = (d: Record<string, unknown>) => ({ get: (k: string) => d[k] }) as never;

test('a client only sees proposals sent to them or accepted', () => {
  assert.equal(shownToClient({ status: 'sent', audience: 'current' }), true);
  assert.equal(shownToClient({ status: 'won', audience: 'returning', archived: true }), true);
  assert.equal(shownToClient({ status: 'draft', audience: 'current' }), false);
  assert.equal(shownToClient({ status: 'lost', audience: 'current' }), false);
  assert.equal(shownToClient({ status: 'sent', audience: 'current', archived: true }), false);
  assert.equal(shownToClient({ status: 'sent', audience: 'new' }), false);
});

test('the linked brand only counts when the proposal is not for a new client', () => {
  assert.equal(linkedBrandId(snap({ brandId: 'caobos', audience: 'current' })), 'caobos');
  assert.equal(linkedBrandId(snap({ brandId: 'caobos', audience: 'new' })), null);
  assert.equal(linkedBrandId(snap({ brandId: 'caobos' })), null);
  assert.equal(linkedBrandId(snap({ audience: 'current' })), null);
});
