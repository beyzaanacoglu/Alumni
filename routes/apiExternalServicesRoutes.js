const ApiExternalServicesController = require('../controllers/apiExternalServicesController');
const { checkRole } = require('../middlewares/roleMiddleware');

/**
 * Dispatches External Service API routes:
 * - GET  /api/config/public       (Public: reCAPTCHA public config)
 * - POST /api/mail/test           (Admin only: Mailtrap test email)
 * - POST /api/ai/classify-mail    (Authenticated: AI mail/request classifier)
 */
async function handleApiExternalServicesRoutes(req, res, pathWithoutPrefix) {
  const method = req.method;
  const path = pathWithoutPrefix.toLowerCase();

  if (method === 'GET' && path === '/api/config/public') {
    await ApiExternalServicesController.getPublicConfig(req, res);
    return true;
  }

  if (method === 'POST' && path === '/api/mail/test') {
    if (!checkRole(req, res, ['admin'])) return true;
    await ApiExternalServicesController.sendTestMail(req, res);
    return true;
  }

  if (method === 'POST' && path === '/api/ai/classify-mail') {
    await ApiExternalServicesController.classifyMail(req, res);
    return true;
  }

  if (method === 'POST' && path === '/api/inbound-emails/classify') {
    await ApiExternalServicesController.classifyInboundEmail(req, res);
    return true;
  }

  return false;
}

module.exports = {
  handleApiExternalServicesRoutes
};
