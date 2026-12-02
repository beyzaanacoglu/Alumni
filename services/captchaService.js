/**
 * Captcha Service (Business Layer: Controller -> captchaService -> recaptchaProvider)
 * Validates Google reCAPTCHA tokens on register and password reset endpoints.
 */

const recaptchaProvider = require('../providers/recaptchaProvider');

function getPublicConfig() {
  const enabled = String(process.env.RECAPTCHA_ENABLED || 'false').toLowerCase() === 'true';
  const siteKey = (process.env.RECAPTCHA_SITE_KEY || '').trim();
  return {
    recaptchaEnabled: enabled && Boolean(siteKey),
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
