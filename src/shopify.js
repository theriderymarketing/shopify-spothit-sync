import crypto from 'node:crypto';

/**
 * Verify Shopify webhook HMAC signature.
 * Shopify signs the raw request body with the webhook secret using HMAC-SHA256
 * and sends the base64 digest in the `X-Shopify-Hmac-Sha256` header.
 */
export function verifyShopifyHmac(rawBody, hmacHeader, secret) {
  if (!hmacHeader || !secret) return false;

  const digest = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('base64');

  const a = Buffer.from(digest, 'utf8');
  const b = Buffer.from(hmacHeader, 'utf8');
  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}
