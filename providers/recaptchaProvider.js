/**
 * Google reCAPTCHA Verification Provider
 * Uses Google's siteverify endpoint with Node.js built-in fetch.
 * Enforced whenever RECAPTCHA_SECRET_KEY is configured (unless RECAPTCHA_ENABLED='false').
 */

const RECAPTCHA_VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';

async function verifyToken(token, remoteIp = null) {
  const rawFlag = process.env.RECAPTCHA_ENABLED;
  const explicitlyDisabled = rawFlag !== undefined && String(rawFlag).trim().toLowerCase() === 'false';
  const secret = (process.env.RECAPTCHA_SECRET_KEY || '').trim();

  if (explicitlyDisabled || !secret) {
    return {
      success: true,
      provider: 'google-recaptcha',
      mode: 'dev-bypass',
      message: 'reCAPTCHA verification bypassed (RECAPTCHA_SECRET_KEY not set or RECAPTCHA_ENABLED=false).'
    };
  }

  if (!token || typeof token !== 'string' || !token.trim()) {
    return {
      success: false,
      provider: 'google-recaptcha',
      mode: 'enforced',
      errorCodes: ['missing-input-response'],
      message: 'Please complete the Google reCAPTCHA verification.'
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
    message: data.success ? 'reCAPTCHA verified.' : 'Google reCAPTCHA verification failed. Please try again.'
  };
}

module.exports = {
  verifyToken
};
