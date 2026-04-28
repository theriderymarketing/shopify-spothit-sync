# shopify-spothit-sync

Real-time sync of new Shopify customers into a Spot-Hit contact list.

The webhook receiver is a **Cloudflare Worker** auto-deployed from this GitHub repository. No server, no VPS, no Vercel. Just `git push` → Worker is updated.

## How it works

```
Shopify  ──POST customers/create + HMAC──►  Cloudflare Worker (https://shopify-spothit-sync.<acct>.workers.dev/webhook)
                                                       │
                                                       ├─ verify HMAC-SHA256 (WebCrypto)
                                                       ├─ map customer → Spot-Hit contact
                                                       └─ POST /api/contacts/import ──► Spot-Hit
```

The Worker code lives entirely in this repo (`src/worker.js`). A GitHub Actions workflow runs on every push to `main` and deploys it via `wrangler`.

## One-time setup

### 1 — Cloudflare account (free)

1. Sign up at https://dash.cloudflare.com (free, no credit card).
2. Note your **Account ID** (visible right side of any zone, or `Workers & Pages` page).
3. Create an API token: *My Profile → API Tokens → Create Token → Edit Cloudflare Workers* (template). Copy the token.

### 2 — Shopify webhook

In your Shopify admin: *Settings → Notifications → Webhooks → Create webhook*.

| Field   | Value                                                            |
|---------|------------------------------------------------------------------|
| Event   | **Création de client** (Customer creation)                       |
| Format  | JSON                                                             |
| URL     | `https://shopify-spothit-sync.<your-cf-subdomain>.workers.dev/webhook` |

The shop's webhook signing secret is shown at the top of the Webhooks page
(`Vos webhooks seront signés avec …`). Copy it; you will paste it into a
GitHub secret below.

### 3 — Spot-Hit

- Create your target list in Spot-Hit, copy its numeric ID.
- *Mon compte → API* → copy your API key.

### 4 — GitHub secrets

In *Settings → Secrets and variables → Actions* add:

| Secret                     | Value                                                  |
|----------------------------|--------------------------------------------------------|
| `CF_API_TOKEN`             | Cloudflare API token (step 1)                          |
| `CF_ACCOUNT_ID`            | Cloudflare Account ID (step 1)                         |
| `SHOPIFY_WEBHOOK_SECRET`   | Shop webhook secret (step 2)                           |
| `SPOTHIT_API_KEY`          | Spot-Hit key (step 3)                                  |
| `SPOTHIT_LIST_ID`          | Spot-Hit list id (step 3)                              |

### 5 — Trigger first deploy

Push any commit to `main` (or use *Actions → deploy-worker → Run workflow*). The action runs `wrangler deploy`, prints the public URL of your worker, and uploads the runtime secrets.

Paste the printed URL (with `/webhook` suffix) into the Shopify webhook field. Done.

## Marketing consent (CNIL / GDPR)

Default behavior: only customers who opted in to email or SMS marketing
(`email_marketing_consent.state === 'subscribed'` or
`sms_marketing_consent.state === 'subscribed'`) are synced.

To override, edit `wrangler.toml` and set `SYNC_NON_MARKETING = "true"`.
Only do this if you have a documented legal basis.

## Local development

```bash
npm install
npm test                  # 3 unit tests on the mapping/consent logic
npx wrangler dev          # local Worker on http://127.0.0.1:8787
```

To test against the live Spot-Hit and a real HMAC, replay a Shopify webhook
through the Shopify CLI or `curl` with a manually computed signature.

## License

MIT
