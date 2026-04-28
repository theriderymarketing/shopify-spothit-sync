/**
 * Cloudflare Worker — Shopify customers/create webhook → Spot-Hit.
 *
 * Routes:
 *   GET  /            → liveness probe
 *   POST /webhook     → Shopify webhook receiver (HMAC verified)
 *
 * Env (Worker secrets, not committed):
 *   SHOPIFY_WEBHOOK_SECRET   webhook signing secret from Shopify admin
 *   SPOTHIT_API_KEY          Spot-Hit API key
 *   SPOTHIT_LIST_ID          Spot-Hit target list id
 *   SYNC_NON_MARKETING       'true' to push non-opted-in customers
 */

import { upsertContact } from './spothit.js';
import { shopifyCustomerToSpotHit, shouldSync } from './sync.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'GET') {
      return json({ ok: true, service: 'shopify-spothit-sync' });
    }
    if (request.method !== 'POST' || url.pathname !== '/webhook') {
      return new Response('not found', { status: 404 });
    }

    const rawBody = await request.text();
    const hmac = request.headers.get('x-shopify-hmac-sha256');

    const valid = await verifyShopifyHmac(
      rawBody,
      hmac,
      env.SHOPIFY_WEBHOOK_SECRET
    );
    if (!valid) return new Response('invalid hmac', { status: 401 });

    let customer;
    try {
      customer = JSON.parse(rawBody);
    } catch {
      return new Response('invalid json', { status: 400 });
    }

    const allowNonMarketing = env.SYNC_NON_MARKETING === 'true';
    if (!shouldSync(customer, { allowNonMarketing })) {
      return json({ skipped: 'no marketing consent' });
    }

    const contact = shopifyCustomerToSpotHit(customer);
    if (!contact) return json({ skipped: 'no phone or email' });

    try {
      const result = await upsertContact({
        apiKey: env.SPOTHIT_API_KEY,
        listId: env.SPOTHIT_LIST_ID,
        contact,
      });
      return json({ synced: true, shopifyId: customer.id, spothit: result });
    } catch (err) {
      // 5xx triggers Shopify's automatic retry (up to 19 attempts over 48h).
      return json({ error: err.message }, 500);
    }
  },
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * HMAC-SHA256 verification using the WebCrypto API (Cloudflare runtime).
 * Constant-time compare via crypto.subtle.verify.
 */
async function verifyShopifyHmac(rawBody, signatureB64, secret) {
  if (!signatureB64 || !secret) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const signatureBytes = Uint8Array.from(atob(signatureB64), (c) =>
    c.charCodeAt(0)
  );

  return crypto.subtle.verify('HMAC', key, signatureBytes, enc.encode(rawBody));
}
