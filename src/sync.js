/**
 * Map a Shopify customer payload to a Spot-Hit contact.
 *
 * Shopify webhook `customers/create` payload reference:
 *   https://shopify.dev/docs/api/admin-rest/2024-10/resources/customer#resource-object
 *
 * Spot-Hit contact fields: telephone, email, nom, prenom, ville,
 * date_naissance, smslongs, custom1..custom10
 */
export function shopifyCustomerToSpotHit(customer) {
  const phone = pickPhone(customer);
  const email = (customer.email || '').trim().toLowerCase();

  if (!phone && !email) return null;

  const contact = {
    nom: customer.last_name || '',
    prenom: customer.first_name || '',
    custom1: customer.id ? String(customer.id) : '',
    custom2: customer.tags || '',
  };

  if (phone) contact.telephone = phone;
  if (email) contact.email = email;

  const city = customer.default_address?.city || customer.addresses?.[0]?.city;
  if (city) contact.ville = city;

  return contact;
}

/**
 * Spot-Hit expects E.164-ish phone numbers without the leading +.
 * Shopify gives `phone` in E.164 (e.g. "+33612345678"). We strip the +.
 * If only a default_address phone exists, we use that.
 */
function pickPhone(customer) {
  const raw = customer.phone || customer.default_address?.phone || '';
  const digits = String(raw).replace(/[^\d+]/g, '');
  if (!digits) return '';
  return digits.startsWith('+') ? digits.slice(1) : digits;
}

/**
 * Decide whether this customer should be synced based on
 * marketing-consent flags. Shopify exposes:
 *   - email_marketing_consent.state = subscribed | not_subscribed | pending
 *   - sms_marketing_consent.state   = subscribed | not_subscribed | pending
 */
export function shouldSync(customer, { allowNonMarketing = false } = {}) {
  if (allowNonMarketing) return true;

  const emailOk = customer.email_marketing_consent?.state === 'subscribed';
  const smsOk = customer.sms_marketing_consent?.state === 'subscribed';

  return emailOk || smsOk;
}
