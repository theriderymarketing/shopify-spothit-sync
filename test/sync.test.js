import test from 'node:test';
import assert from 'node:assert/strict';

import { shopifyCustomerToSpotHit, shouldSync } from '../src/sync.js';
import { verifyShopifyHmac } from '../src/shopify.js';
import crypto from 'node:crypto';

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
  const c = shopifyCustomerToSpotHit({ first_name: 'X' });
  assert.equal(c, null);
});

test('shouldSync respects marketing consent', () => {
  const subscribed = { email_marketing_consent: { state: 'subscribed' } };
  const not = { email_marketing_consent: { state: 'not_subscribed' } };

  assert.equal(shouldSync(subscribed), true);
  assert.equal(shouldSync(not), false);
  assert.equal(shouldSync(not, { allowNonMarketing: true }), true);
});

test('verifyShopifyHmac accepts valid signature', () => {
  const secret = 'shpss_test';
  const body = Buffer.from('{"id":1}');
  const digest = crypto.createHmac('sha256', secret).update(body).digest('base64');

  assert.equal(verifyShopifyHmac(body, digest, secret), true);
  assert.equal(verifyShopifyHmac(body, 'wrong', secret), false);
});
