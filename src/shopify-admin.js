const API_VERSION = '2024-10';

/**
 * Fetch customers created strictly after `sinceId` from Shopify Admin REST API.
 * Returns customers ordered by id ascending (Shopify default with since_id).
 *
 * Auth: Custom App Admin API access token (starts with `shpat_`) sent in
 * `X-Shopify-Access-Token` header.
 *
 * Docs: https://shopify.dev/docs/api/admin-rest/2024-10/resources/customer#get-customers
 */
export async function listCustomersSince({ shop, accessToken, sinceId = 0, limit = 250 }) {
  const url = new URL(`https://${shop}/admin/api/${API_VERSION}/customers.json`);
  url.searchParams.set('since_id', String(sinceId));
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('fields', [
    'id',
    'email',
    'phone',
    'first_name',
    'last_name',
    'tags',
    'default_address',
    'email_marketing_consent',
    'sms_marketing_consent',
    'created_at',
  ].join(','));

  const res = await fetch(url, {
    headers: {
      'X-Shopify-Access-Token': accessToken,
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Shopify Admin API ${res.status}: ${text.slice(0, 300)}`);
  }

  const data = await res.json();
  return data.customers || [];
}
