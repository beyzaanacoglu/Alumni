/**
 * Google reCAPTCHA Verification Provider
 * Uses Google's siteverify endpoint with Node.js built-in fetch.
 * Supports flexible local development bypass when RECAPTCHA_ENABLED !== 'true' or secret key is absent.
 */

const RECAPTCHA_VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';

async function verifyToken(token, remoteIp = null) {
  const enabled = String(process.env.RECAPTCHA_ENABLED || 'false').toLowerCase() === 'true';
  const secret = (process.env.RECAPTCHA_SECRET_KEY || '').trim();

  if (!enabled || !secret) {
    return {
      success: true,
      provider: 'google-recaptcha',
      mode: 'dev-bypass',
      message: 'reCAPTCHA verification bypassed in local/flexible mode.'
    };
  }

  if (!token || typeof token !== 'string' || !token.trim()) {
    return {
      success: false,
      provider: 'google-recaptcha',
      mode: 'enforced',
      errorCodes: ['missing-input-response'],
      message: 'reCAPTCHA token is required.'
    };
  }

  const params = new URLSearchParams({
    secret,
    response: token.trim()
  });
  if (remoteIp) {
    params.append('remoteip', remoteIp);
  }

  const response = await fetch(RECAPTCHA_VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });

  const data = await response.json();
  return {
    success: Boolean(data.success),
    provider: 'google-recaptcha',
    mode: 'enforced',
    score: data.score,
    hostname: data.hostname,
    errorCodes: data['error-codes'] || [],
    message: data.success ? 'reCAPTCHA verified.' : 'reCAPTCHA verification failed.'
  };
}

module.exports = {
  verifyToken
};
