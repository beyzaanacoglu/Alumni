/**
 * External Services Controller (Mailtrap Test, Public Captcha Config, AI Mail Classifier)
 * Architecture: Controller -> Service -> Provider
 */

const mailService = require('../services/mailService');
const captchaService = require('../services/captchaService');
const mailClassificationService = require('../services/mailClassificationService');

function getRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 1e6) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', err => reject(err));
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

const ApiExternalServicesController = {
  /**
   * GET /api/config/public
   * Exposes non-sensitive frontend configuration (e.g., reCAPTCHA site key).
   */
  async getPublicConfig(req, res) {
    return sendJson(res, 200, captchaService.getPublicConfig());
  },

  /**
   * POST /api/mail/test (Admin only)
   * Sends a test email via Mailtrap Sandbox API to verify mail integration.
   */
  async sendTestMail(req, res) {
    try {
      const rawBody = await getRequestBody(req);
      let parsed = {};
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON format.' });
      }

      const to = (parsed.to || req.user?.email || '').trim();
      if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        return sendJson(res, 400, { error: 'A valid recipient email address ("to") is required.' });
      }

      const result = await mailService.sendTestEmail(to, req.user);
      return sendJson(res, 200, {
        success: true,
        message: result.simulated
          ? 'Test email simulated in server console (set MAILTRAP_API_TOKEN & MAILTRAP_INBOX_ID in .env for live Mailtrap delivery).'
          : `Test email sent to ${to} via Mailtrap Sandbox API.`,
        result
      });
    } catch (err) {
      return sendJson(res, err.statusCode || 502, {
        success: false,
        error: err.message || 'Failed to send test email.'
      });
    }
  },

  /**
   * POST /api/ai/classify-mail (Authenticated)
   * Classifies an incoming email/request and returns structured metadata + suggested reply.
   */
  async classifyMail(req, res) {
    try {
      const rawBody = await getRequestBody(req);
      let parsed = {};
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON format.' });
      }

      const { subject = '', body = '', senderEmail = '', autoSendDraft = false } = parsed;
      if (!String(subject).trim() && !String(body).trim()) {
        return sendJson(res, 400, { error: 'At least "subject" or "body" is required for classification.' });
      }

      const result = await mailClassificationService.classifyIncomingMail({
        subject: String(subject),
        body: String(body),
        senderEmail: String(senderEmail || req.user?.email || ''),
        autoSendDraft: Boolean(autoSendDraft)
      });

      return sendJson(res, 200, {
        success: true,
        ...result
      });
    } catch (err) {
      return sendJson(res, 500, {
        success: false,
        error: err.message || 'AI classification failed.'
      });
    }
  },

  /**
   * POST /api/inbound-emails/classify (Authenticated)
   * Validates { sender, subject, body, receivedAt?, sendAutoReply? }, classifies via Gemini
   * (with local fallback), generates autoReplyDraft, and creates a draft JobPosting / Announcement
   * when applicable (returns 201 Created if a draft record was created, 200 OK otherwise).
   */
  async classifyInboundEmail(req, res) {
    try {
      const rawBody = await getRequestBody(req);
      let parsed = {};
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, {
          status: 400,
          error: 'Bad Request',
          message: 'Invalid JSON format.'
        });
      }

      const sender = typeof parsed.sender === 'string' ? parsed.sender.trim() : '';
      const subject = typeof parsed.subject === 'string' ? parsed.subject.trim() : '';
      const body = typeof parsed.body === 'string' ? parsed.body.trim() : '';
      const receivedAt = parsed.receivedAt ? String(parsed.receivedAt) : new Date().toISOString();
      const sendAutoReply = Boolean(parsed.sendAutoReply);

      const missing = [];
      if (!sender) missing.push('sender');
      if (!subject) missing.push('subject');
      if (!body) missing.push('body');

      if (missing.length > 0) {
        return sendJson(res, 400, {
          status: 400,
          error: 'Bad Request',
          message: `Missing required fields: ${missing.join(', ')}.`,
          missingFields: missing
        });
      }

      const result = await mailClassificationService.classifyInboundEmail({
        sender,
        subject,
        body,
        receivedAt,
        sendAutoReply
      });

      const statusCode = result.draftRecord && result.draftRecord.created ? 201 : 200;
      return sendJson(res, statusCode, {
        success: true,
        ...result
      });
    } catch (err) {
      return sendJson(res, 500, {
        success: false,
        error: err.message || 'Inbound email classification failed.'
      });
    }
  }
};

module.exports = ApiExternalServicesController;
