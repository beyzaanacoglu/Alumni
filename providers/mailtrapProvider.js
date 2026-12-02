/**
 * Mailtrap Sandbox HTTP API Provider
 * Docs: https://api-docs.mailtrap.io/docs/mailtrap-api-docs/
 * Uses Node.js built-in fetch (no external npm packages required).
 */

const MAILTRAP_SANDBOX_BASE = 'https://sandbox.api.mailtrap.io/api/send';
const MAILTRAP_LIVE_URL = 'https://send.api.mailtrap.io/api/send';

/**
 * Sends an email through Mailtrap HTTP API (supports both 'sandbox' and 'live' modes via MAILTRAP_MODE).
 * Falls back to a safe local console simulation when credentials are not configured.
 *
 * @param {Object} params
 * @param {{ email: string, name?: string }} params.from
 * @param {Array<{ email: string, name?: string }>} params.to
 * @param {string} params.subject
 * @param {string} params.text
 * @param {string} [params.html]
 * @param {string} [params.category]
 */
async function sendMail({ from, to, subject, text, html, category = 'General' }) {
  const mode = (process.env.MAILTRAP_MODE || 'sandbox').trim().toLowerCase();
  const apiToken = (process.env.MAILTRAP_API_TOKEN || '').trim();
  const inboxId = (process.env.MAILTRAP_INBOX_ID || '').trim();

  const isMissingCreds = mode === 'live' ? !apiToken : (!apiToken || !inboxId);
  if (isMissingCreds) {
    console.log(
      `[MAILTRAP DEV-SIMULATION] MAILTRAP_API_TOKEN${mode === 'sandbox' ? ' or MAILTRAP_INBOX_ID' : ''} not set.\n` +
      `  Mode    : ${mode}\n` +
      `  From    : ${from.name ? `${from.name} <${from.email}>` : from.email}\n` +
      `  To      : ${to.map(r => r.email).join(', ')}\n` +
      `  Subject : ${subject}\n` +
      `  Category: ${category}\n` +
      `  Text    : ${text}`
    );
    return {
      success: true,
      simulated: true,
      provider: `mailtrap-${mode}`,
      message: 'Mailtrap credentials not set; email simulated in server console.'
    };
  }

  const endpoint = mode === 'live'
    ? MAILTRAP_LIVE_URL
    : `${MAILTRAP_SANDBOX_BASE}/${encodeURIComponent(inboxId)}`;
  const payload = {
    from,
    to,
    subject,
    text,
    ...(html ? { html } : {}),
    category
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const rawBody = await response.text();
  let data;
  try {
    data = JSON.parse(rawBody);
  } catch {
    data = { raw: rawBody };
  }

  if (!response.ok) {
    const errMsg = data?.errors?.join(', ') || data?.message || `Mailtrap HTTP ${response.status}`;
    const err = new Error(`Mailtrap send failed: ${errMsg}`);
    err.statusCode = 502;
    err.details = data;
    throw err;
  }

  return {
    success: true,
    simulated: false,
    provider: 'mailtrap-sandbox',
    messageIds: data.message_ids || [],
    response: data
  };
}

module.exports = {
  sendMail
};
