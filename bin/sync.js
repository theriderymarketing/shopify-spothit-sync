#!/usr/bin/env node
/**
 * Entry point invoked by the GitHub Actions cron workflow.
 *
 * Pipeline:
 *   1. Read .state/sync.json from the repo working dir
 *   2. Pull customers from Shopify Admin API where id > lastCustomerId
 *   3. Map each customer → Spot-Hit contact and upsert
 *   4. Write the new highest id back to .state/sync.json (workflow commits it)
 */
import 'dotenv/config';
import { resolve } from 'node:path';

import { listCustomersSince } from '../src/shopify-admin.js';
import { upsertContact } from '../src/spothit.js';
import { shopifyCustomerToSpotHit, shouldSync } from '../src/sync.js';
import { readState, writeState } from '../src/state.js';

const {
  SHOPIFY_STORE,
  SHOPIFY_ADMIN_TOKEN,
  SPOTHIT_API_KEY,
  SPOTHIT_LIST_ID,
  SYNC_NON_MARKETING = 'false',
  STATE_FILE = '.state/sync.json',
  DRY_RUN = 'false',
} = process.env;

function required(name, value) {
  if (!value) {
    console.error(`Missing required env: ${name}`);
    process.exit(1);
  }
}

required('SHOPIFY_STORE', SHOPIFY_STORE);
required('SHOPIFY_ADMIN_TOKEN', SHOPIFY_ADMIN_TOKEN);
required('SPOTHIT_API_KEY', SPOTHIT_API_KEY);
required('SPOTHIT_LIST_ID', SPOTHIT_LIST_ID);

const dryRun = DRY_RUN === 'true';
const allowNonMarketing = SYNC_NON_MARKETING === 'true';
const statePath = resolve(process.cwd(), STATE_FILE);

const state = await readState(statePath);
console.log(`[sync] state: lastCustomerId=${state.lastCustomerId} totalSynced=${state.totalSynced}`);

const customers = await listCustomersSince({
  shop: SHOPIFY_STORE,
  accessToken: SHOPIFY_ADMIN_TOKEN,
  sinceId: state.lastCustomerId,
});

console.log(`[sync] fetched ${customers.length} new customers from Shopify`);

let synced = 0;
let skipped = 0;
let highestId = state.lastCustomerId;

for (const customer of customers) {
  highestId = Math.max(highestId, Number(customer.id));

  if (!shouldSync(customer, { allowNonMarketing })) {
    skipped++;
    continue;
  }
  const contact = shopifyCustomerToSpotHit(customer);
  if (!contact) {
    skipped++;
    continue;
  }

  if (dryRun) {
    console.log(`[sync] DRY_RUN would upsert: ${contact.email || contact.telephone}`);
    synced++;
    continue;
  }

  try {
    await upsertContact({
      apiKey: SPOTHIT_API_KEY,
      listId: SPOTHIT_LIST_ID,
      contact,
    });
    synced++;
  } catch (err) {
    console.error(`[sync] failed for customer ${customer.id}:`, err.message);
    // Stop on failure so we retry next run with the same since_id.
    process.exit(1);
  }
}

const next = await writeState(statePath, {
  lastCustomerId: highestId,
  lastRunAt: new Date().toISOString(),
  totalSynced: state.totalSynced + synced,
});

console.log(`[sync] done: synced=${synced} skipped=${skipped} newLastId=${next.lastCustomerId}`);
