import 'dotenv/config';
import express from 'express';

import { verifyShopifyHmac } from './shopify.js';
import { upsertContact } from './spothit.js';
import { shopifyCustomerToSpotHit, shouldSync } from './sync.js';

const {
  SHOPIFY_WEBHOOK_SECRET,
  SPOTHIT_API_KEY,
  SPOTHIT_LIST_ID,
  PORT = 3000,
  SYNC_NON_MARKETING = 'false',
} = process.env;

if (!SHOPIFY_WEBHOOK_SECRET) throw new Error('SHOPIFY_WEBHOOK_SECRET missing');
if (!SPOTHIT_API_KEY) throw new Error('SPOTHIT_API_KEY missing');
if (!SPOTHIT_LIST_ID) throw new Error('SPOTHIT_LIST_ID missing');

const app = express();

app.get('/health', (_req, res) => res.json({ ok: true }));

/**
 * Shopify webhook endpoint.
 * - Mount BEFORE any json/body parser so we can verify HMAC against the raw bytes.
 * - Verify signature with constant-time compare.
 * - Map customer -> Spot-Hit contact and upsert.
 */
app.post(
  '/webhooks/shopify/customers-create',
  express.raw({ type: 'application/json', limit: '1mb' }),
  async (req, res) => {
    const hmac = req.get('X-Shopify-Hmac-Sha256');
    const topic = req.get('X-Shopify-Topic');
    const shop = req.get('X-Shopify-Shop-Domain');

    if (!verifyShopifyHmac(req.body, hmac, SHOPIFY_WEBHOOK_SECRET)) {
      return res.status(401).send('invalid hmac');
    }

    let customer;
    try {
      customer = JSON.parse(req.body.toString('utf8'));
    } catch {
      return res.status(400).send('invalid json');
    }

    const allowNonMarketing = SYNC_NON_MARKETING === 'true';
    if (!shouldSync(customer, { allowNonMarketing })) {
      return res.status(200).json({ skipped: 'no marketing consent' });
    }

    const contact = shopifyCustomerToSpotHit(customer);
    if (!contact) {
      return res.status(200).json({ skipped: 'no phone or email' });
    }

    try {
      const result = await upsertContact({
        apiKey: SPOTHIT_API_KEY,
        listId: SPOTHIT_LIST_ID,
        contact,
      });
      // Acknowledge fast — Shopify retries on 5xx, not on 200.
      return res.status(200).json({
        synced: true,
        topic,
        shop,
        shopifyId: customer.id,
        spothit: result,
      });
    } catch (err) {
      // Return 500 so Shopify retries (up to 19 attempts over 48h).
      return res.status(500).json({ error: err.message });
    }
  }
);

app.use(express.json());

app.listen(PORT, () => {
  console.log(`shopify-spothit-sync listening on :${PORT}`);
});
