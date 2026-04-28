import test from 'node:test';
import assert from 'node:assert/strict';

import { shopifyCustomerToSpotHit, shouldSync } from '../src/sync.js';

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
