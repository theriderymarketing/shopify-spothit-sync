# shopify-spothit-sync

Sync Shopify customers to a Spot-Hit contact list, in real-time, via Shopify webhooks.

When a customer is created in Shopify (`customers/create`), this service receives the webhook, verifies the HMAC signature, maps the payload to a Spot-Hit contact, and pushes it to the configured Spot-Hit list using `/contacts/import` (idempotent on email/phone — re-sending updates the contact).

## Why webhooks (and not the Shopify Admin API)

Shopify's public storefront JSON API (`/products.json`, `/collections.json`) does **not** expose customer data. To pull customers you would need a private app with the `read_customers` scope. Webhooks are the cleaner path for this use case: Shopify pushes the data, no token rotation, no polling, real-time.

## Architecture

```
Shopify  ──(POST customers/create + HMAC)──►  /webhooks/shopify/customers-create
                                                       │
                                                       ├─ verify HMAC
                                                       ├─ map → Spot-Hit contact
                                                       └─ POST /contacts/import ──► Spot-Hit
```

## Setup

1. **Install**
   ```bash
   npm install
   cp .env.example .env
   ```

2. **Spot-Hit**
   - Create a contact list, note its ID (`SPOTHIT_LIST_ID`).
   - Get your API key from "Mon compte → API" (`SPOTHIT_API_KEY`).

3. **Shopify webhook**
   - Shopify admin → *Settings → Notifications → Webhooks*.
   - Create webhook:
     - Event: `Customer creation`
     - Format: `JSON`
     - URL: `https://your-domain.tld/webhooks/shopify/customers-create`
   - Copy the signing secret shown at the top of the page → `SHOPIFY_WEBHOOK_SECRET`.

4. **Run**
   ```bash
   npm start
   ```

## Environment

| Variable                   | Required | Description                                    |
|----------------------------|----------|------------------------------------------------|
| `SHOPIFY_WEBHOOK_SECRET`   | yes      | Signing secret from Shopify webhook settings   |
| `SPOTHIT_API_KEY`          | yes      | Spot-Hit account API key                       |
| `SPOTHIT_LIST_ID`          | yes      | Target Spot-Hit list ID                        |
| `PORT`                     | no       | HTTP port (default `3000`)                     |
| `SYNC_NON_MARKETING`       | no       | If `true`, sync customers even without consent |

## Marketing consent

By default, only customers who explicitly opted in to email or SMS marketing
(`email_marketing_consent.state === 'subscribed'` or
`sms_marketing_consent.state === 'subscribed'`) are synced. Required for
GDPR / French CNIL compliance. Override with `SYNC_NON_MARKETING=true` only
if you have a documented legal basis.

## Test locally with Shopify

Use `cloudflared` or `ngrok` to expose your local server, then trigger:

```bash
shopify webhook trigger customers/create \
  --address=https://YOUR_TUNNEL/webhooks/shopify/customers-create \
  --shared-secret=$SHOPIFY_WEBHOOK_SECRET
```

## Deploy

Any Node 20+ host works. Recommended:
- **Railway / Fly.io / Render** — git push, set env vars, done.
- **Vercel** — wrap `app` as a serverless export (rewrite needed for raw body).
- **Contabo VPS** — `pm2 start src/server.js --name shopify-spothit-sync`.

## License

MIT
