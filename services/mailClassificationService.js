/**
 * Inbound Email & Request Classification Service
 * Architecture: Controller -> mailClassificationService -> geminiClassificationProvider -> Models/Repositories
 *
 * Classifies inbound emails into 4 domain categories:
 * - job_or_internship_offer  -> creates a 'draft' JobPosting record
 * - community_announcement   -> creates a '[DRAFT]' Announcement record
 * - student_support_request  -> extracts supportType, department, summary
 * - general_inquiry          -> extracts summary
 */

const geminiProvider = require('../providers/geminiClassificationProvider');
const JobPostingModel = require('../models/jobPostingModel');
const AnnouncementModel = require('../models/announcementModel');
const mailService = require('./mailService');

async function createDraftRecord(category, extractedData, sender) {
  if (category === 'job_or_internship_offer') {
    const title = extractedData.title || 'Mezun İş / Staj İlanı';
    const companyName = extractedData.company || 'Alumni Partner';
    const workMode = ['remote', 'hybrid', 'onsite'].includes(extractedData.workMode)
      ? extractedData.workMode
      : 'hybrid';
    const description = extractedData.summary || title;

    try {
      const created = await JobPostingModel.create({
        alumniId: 1,
        title,
        description,
        companyName,
        city: 'Istanbul',
        country: 'TR',
        employmentType: /staj|intern/i.test(`${title} ${description}`) ? 'internship' : 'full_time',
        workMode,
        contactEmail: sender,
        status: 'draft'
      });
      return {
        created: true,
        resourceType: 'job_posting',
        status: 'draft',
        record: created
      };
    } catch (err) {
      // Fallback draft record if PostgreSQL is configured but temporarily unreachable
      return {
        created: true,
        resourceType: 'job_posting',
        status: 'pending_memory_draft',
        warning: err.message,
        record: {
          title,
          companyName,
          workMode,
          description,
          contactEmail: sender,
          status: 'draft',
          createdAt: new Date().toISOString()
        }
      };
    }
  }

  if (category === 'community_announcement') {
    const rawTitle = extractedData.title || 'Topluluk Duyurusu';
    const title = rawTitle.startsWith('[DRAFT]') ? rawTitle : `[DRAFT] ${rawTitle}`;
    const content = extractedData.content || rawTitle;

    try {
      const created = await AnnouncementModel.createAnnouncement({ title, content });
      return {
        created: true,
        resourceType: 'announcement',
        status: 'draft',
        record: { ...created, status: 'draft' }
      };
    } catch (err) {
      return {
        created: true,
        resourceType: 'announcement',
        status: 'pending_memory_draft',
        warning: err.message,
        record: {
          title,
          content,
          status: 'draft',
          createdAt: new Date().toISOString()
        }
      };
    }
  }

  return null;
}

/**
 * Main entry point for POST /api/inbound-emails/classify
 */
async function classifyInboundEmail({ sender, subject, body, receivedAt, sendAutoReply = false }) {
  const aiResult = await geminiProvider.classifyInboundEmail({
    sender,
    subject,
    body,
    receivedAt
  });

  const draftRecord = await createDraftRecord(aiResult.category, aiResult.extractedData, sender);

  let autoReplyDispatch = null;
  if (sendAutoReply && sender && aiResult.autoReplyDraft) {
    try {
      autoReplyDispatch = await mailService.sendEmail({
        toEmail: sender,
        subject: `Re: ${subject}`,
        text: aiResult.autoReplyDraft,
        category: `AI-AutoReply:${aiResult.category}`
      });
    } catch (mailErr) {
      autoReplyDispatch = { success: false, error: mailErr.message };
    }
  }

  return {
    provider: aiResult.provider,
    model: aiResult.model,
    fallback: aiResult.fallback,
    ...(aiResult.fallbackReason ? { fallbackReason: aiResult.fallbackReason } : {}),
    inbound: {
      sender,
      subject,
      receivedAt: aiResult.receivedAt
    },
    category: aiResult.category,
    extractedData: aiResult.extractedData,
    autoReplyDraft: aiResult.autoReplyDraft,
    draftRecord,
    ...(autoReplyDispatch ? { autoReplyDispatch } : {})
  };
}

/**
 * Backwards-compatible alias for legacy /api/ai/classify-mail
 */
async function classifyIncomingMail({ subject, body, senderEmail = '', autoSendDraft = false }) {
  return classifyInboundEmail({
    sender: senderEmail || 'unknown@byusforus.edu',
    subject: subject || 'Inbound Request',
    body: body || subject || '',
    sendAutoReply: autoSendDraft
  });
}

module.exports = {
  classifyInboundEmail,
  classifyIncomingMail
};
