import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { shopifyCustomerToSpotHit, shouldSync } from '../src/sync.js';
import { readState, writeState } from '../src/state.js';

test('maps Shopify customer to Spot-Hit contact', () => {
  const c = shopifyCustomerToSpotHit({
    id: 123,
    first_name: 'Axel',
    last_name: 'Dupont',
    email: 'AXEL@theridery.com',
    phone: '+33612345678',
    tags: 'kite, marseille',
    default_address: { city: 'Marseille' },
  });

  assert.equal(c.email, 'axel@theridery.com');
  assert.equal(c.telephone, '33612345678');
  assert.equal(c.prenom, 'Axel');
  assert.equal(c.nom, 'Dupont');
  assert.equal(c.ville, 'Marseille');
  assert.equal(c.custom1, '123');
});

test('returns null when no phone and no email', () => {
  assert.equal(shopifyCustomerToSpotHit({ first_name: 'X' }), null);
});

test('shouldSync respects marketing consent', () => {
  const subscribed = { email_marketing_consent: { state: 'subscribed' } };
  const not = { email_marketing_consent: { state: 'not_subscribed' } };

  assert.equal(shouldSync(subscribed), true);
  assert.equal(shouldSync(not), false);
  assert.equal(shouldSync(not, { allowNonMarketing: true }), true);
});

test('state read returns defaults when file missing', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sync-state-'));
  const path = join(dir, 'missing.json');
  const s = await readState(path);
  assert.deepEqual(s, { lastCustomerId: 0, lastRunAt: null, totalSynced: 0 });
  await rm(dir, { recursive: true });
});

test('state round-trip preserves lastCustomerId', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sync-state-'));
  const path = join(dir, 'sync.json');
  await writeState(path, { lastCustomerId: 42, totalSynced: 7 });
  const s = await readState(path);
  assert.equal(s.lastCustomerId, 42);
  assert.equal(s.totalSynced, 7);
  assert.ok(s.lastRunAt);
  await rm(dir, { recursive: true });
});
