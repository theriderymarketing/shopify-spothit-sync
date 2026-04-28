const SPOTHIT_BASE_URL = 'https://www.spot-hit.fr/api';

/**
 * Add or update a contact in a Spot-Hit list.
 *
 * Spot-Hit's `/contacts/import` endpoint expects an array of contacts and is
 * idempotent on (telephone, email, listes) — re-sending updates the contact.
 *
 * Docs: https://www.spot-hit.fr/documentation-api-envoi-sms#api-contacts-import
 */
export async function upsertContact({ apiKey, listId, contact }) {
  const payload = {
    key: apiKey,
    listes: [String(listId)],
    contacts: [contact],
  };

  const res = await fetch(`${SPOTHIT_BASE_URL}/contacts/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = { raw: text };
  }

  if (!res.ok || body.resultat === 0) {
    const err = new Error(
      `Spot-Hit upsert failed: HTTP ${res.status} — ${body.erreurs || body.raw || 'unknown'}`
    );
    err.status = res.status;
    err.body = body;
    throw err;
  }

  return body;
}
