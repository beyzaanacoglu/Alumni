/**
 * AI Mail & Request Classification Service
 * Flow: Controller -> mailClassificationService -> aiClassificationProvider
 * Classifies incoming emails/requests (Mail A <-> Server <-> AI) into structured
 * category, priority, sentiment, targetTeam, summary, and suggestedReply.
 */

const aiClassificationProvider = require('../providers/aiClassificationProvider');
const mailService = require('./mailService');

async function classifyIncomingMail({ subject, body, senderEmail = '', autoSendDraft = false }) {
  const result = await aiClassificationProvider.classify({ subject, body, senderEmail });

  let mailDispatch = null;
  if (autoSendDraft && senderEmail && result?.classification?.suggestedReply) {
    mailDispatch = await mailService.sendEmail({
      toEmail: senderEmail,
      subject: `Re: ${subject || 'By Us For Us Talebiniz'}`,
      text: result.classification.suggestedReply,
      category: `AI-AutoReply:${result.classification.category}`
    });
  }

  return {
    ...result,
    ...(mailDispatch ? { mailDispatch } : {})
  };
}

module.exports = {
  classifyIncomingMail
};
