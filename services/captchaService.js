/**
 * Captcha Service (Business Layer: Controller -> captchaService -> recaptchaProvider)
 * Validates Google reCAPTCHA tokens on register and password reset endpoints.
 * Automatically active whenever RECAPTCHA_SITE_KEY / RECAPTCHA_SECRET_KEY are set
 * (unless RECAPTCHA_ENABLED is explicitly set to 'false').
 */

const recaptchaProvider = require('../providers/recaptchaProvider');

function isCaptchaFlagEnabled() {
  const raw = process.env.RECAPTCHA_ENABLED;
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return true; // auto-enable when keys are provided
  }
  return String(raw).trim().toLowerCase() !== 'false';
}

function getPublicConfig() {
  const siteKey = (process.env.RECAPTCHA_SITE_KEY || '').trim();
  const enabled = isCaptchaFlagEnabled() && Boolean(siteKey);
  return {
    recaptchaEnabled: enabled,
    recaptchaSiteKey: enabled ? siteKey : ''
  };
}

async function verifyCaptcha(token, remoteIp = null) {
  return recaptchaProvider.verifyToken(token, remoteIp);
}

module.exports = {
  getPublicConfig,
  verifyCaptcha
};
