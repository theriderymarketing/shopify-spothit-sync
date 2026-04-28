# shopify-spothit-sync

Sync new Shopify customers into a Spot-Hit list. **100% GitHub** — no server, no VPS.

A GitHub Actions cron runs every 15 minutes, polls the Shopify Admin API for customers created since the last run, and pushes them to Spot-Hit. Progress (last seen customer id) is committed back to the repo, so the next run picks up exactly where the previous one stopped.

## Architecture

```
              ┌─ every 15 min ─┐
GitHub Actions ─► node bin/sync.js
                    ├─ read .state/sync.json (lastCustomerId)
                    ├─ GET shopify.com/admin/customers.json?since_id=N
                    ├─ map → POST spot-hit.fr/api/contacts/import
                    └─ write .state/sync.json + git commit
```

No webhook server, no third-party host. State is the repo itself.

## One-time setup

### 1 — Shopify Custom App (gives the access token)

In your Shopify admin:

1. *Settings → Apps and sales channels → Develop apps → Create app*.
2. *Configuration → Admin API integration → Configure*.
3. Grant scope: **`read_customers`** (the only one needed).
4. *Install app*. Then in *API credentials*, copy:
   - **Admin API access token** (`shpat_…`) → secret `SHOPIFY_ADMIN_TOKEN`
   - Note the shop domain `xxx.myshopify.com` → secret `SHOPIFY_STORE`

The "API key" and "API secret key" shown there are for OAuth/webhooks; this project does not use them.

### 2 — Spot-Hit

- Create a contact list, copy its numeric id → secret `SPOTHIT_LIST_ID`
- *Mon compte → API* → copy your key → secret `SPOTHIT_API_KEY`

### 3 — Configure GitHub repository secrets

Go to *Settings → Secrets and variables → Actions* and add:

| Secret                 | Value                                |
|------------------------|--------------------------------------|
| `SHOPIFY_ADMIN_TOKEN`  | `shpat_…`                             |
| `SHOPIFY_STORE`        | `theridery.myshopify.com`             |
| `SPOTHIT_API_KEY`      | from Spot-Hit                         |
| `SPOTHIT_LIST_ID`      | numeric list id                       |

Optionally, add a **variable** `SYNC_NON_MARKETING=true` if you want to push customers without explicit opt-in (read the GDPR/CNIL warning below first).

### 4 — Trigger first run

*Actions* tab → **shopify-spothit-sync** → *Run workflow* (with `dry_run=true` the first time to verify mapping without writing to Spot-Hit). After it succeeds, the cron takes over.

## Backfill behavior

`.state/sync.json` ships with `lastCustomerId: 0`, so the **first real run will push every existing customer** to Spot-Hit, in id order. If you want to start from "today" instead, set `lastCustomerId` to the highest current customer id before the first run (you can find it via *Customers* in Shopify admin and inspecting the URL of the most recent one).

## Marketing consent (CNIL / GDPR)

Default behavior: only customers who opted in to email or SMS marketing
(`email_marketing_consent.state === 'subscribed'` or
`sms_marketing_consent.state === 'subscribed'`) are pushed.

Set repository variable `SYNC_NON_MARKETING=true` only if you have a
documented legal basis for sending unsolicited messages.

## Local development

```bash
cp .env.example .env
# fill in values
npm install
npm test
npm run sync:dry   # dry-run against Shopify, no writes to Spot-Hit
```

## License

MIT
