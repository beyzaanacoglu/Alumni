/**
 * Google Gemini API (Google AI Studio) Classification Provider
 * Uses Node.js built-in fetch against generativelanguage.googleapis.com REST API (no external SDK).
 * Falls back gracefully to a deterministic rule-based classifier when GEMINI_API_KEY is not set
 * or when the remote API is unreachable.
 */

const VALID_CATEGORIES = [
  'job_or_internship_offer',
  'student_support_request',
  'community_announcement',
  'general_inquiry'
];

function inferWorkMode(text) {
  if (/uzaktan|remote|evden/.test(text)) return 'remote';
  if (/hibrit|hybrid/.test(text)) return 'hybrid';
  if (/ofis|onsite|yüz yüze|yerinde/.test(text)) return 'onsite';
  return 'hybrid';
}

function inferCompany(subject, body) {
  const combined = `${subject} ${body}`;
  const match = combined.match(/(?:şirketimiz|firma|company|at|bünyesinde)\s+([A-ZÇĞİÖŞÜ][\wÇĞİÖŞÜçğıöşü&.\- ]{1,35})/i);
  if (match && match[1]) return match[1].trim();
  return 'Alumni Partner Company';
}

function inferSupportType(text) {
  if (/burs|scholarship|maddi|destek|grant/.test(text)) return 'scholarship';
  if (/mentör|mentor|danışman|kariyer tavsiye/.test(text)) return 'mentorship';
  if (/staj|intern/.test(text)) return 'internship';
  return 'general_support';
}

function inferDepartment(text) {
  if (/ybs|mis|yönetim bilişim|management information/.test(text)) return 'Management Information Systems';
  if (/bilgisayar|computer|yazılım|software/.test(text)) return 'Computer Engineering';
  if (/endüstri|industrial/.test(text)) return 'Industrial Engineering';
  if (/işletme|business/.test(text)) return 'Business Administration';
  return 'Management Information Systems';
}

function summarize(text, maxLen = 180) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 3)}...` : clean;
}

/**
 * Deterministic rule-based local fallback classifier.
 */
function fallbackClassify({ sender, subject, body, receivedAt }) {
  const combined = `${subject} ${body}`.toLowerCase();
  let category = 'general_inquiry';
  let extractedData = {};
  let autoReplyDraft = '';

  const isStudentSupport =
    /burs|scholarship|mentör|mentor|staj arıyorum|staj talebi|destek talebi|öğrenciyim|student/.test(combined) &&
    !/arıyoruz|açık pozisyon|ilanımız|hiring|we are looking|başvuru kabul/.test(combined);

  const isJobOffer =
    /iş ilanı|staj ilanı|açık pozisyon|arıyoruz|hiring|job offer|internship offer|we are looking|kariyer fırsatı|ekibimize/.test(combined);

  const isAnnouncement =
    /duyuru|etkinlik|seminer|webinar|buluşma|summit|workshop|konferans|panel|topluluk/.test(combined);

  if (isJobOffer) {
    category = 'job_or_internship_offer';
    extractedData = {
      title: String(subject || 'Mezun İş / Staj Fırsatı').trim(),
      company: inferCompany(subject, body),
      workMode: inferWorkMode(combined),
      summary: summarize(body)
    };
    autoReplyDraft =
      `Merhaba,\n\nBy Us For Us Alumni Portal ile paylaştığınız "${extractedData.title}" fırsatı için teşekkür ederiz. ` +
      `İlanınız taslak (draft) olarak Kariyer & İlanlar sistemimize kaydedilmiştir; yönetici onayının ardından öğrencilerimiz ve mezunlarımızla paylaşılacaktır.\n\nSaygılarımızla,\nBy Us For Us Alumni Portal Ekibi`;
  } else if (isStudentSupport) {
    category = 'student_support_request';
    const supportType = inferSupportType(combined);
    const department = inferDepartment(combined);
    extractedData = {
      supportType,
      department,
      summary: summarize(body)
    };
    autoReplyDraft =
      `Merhaba,\n\n"${subject}" konulu ${supportType} destek talebiniz alınmıştır. ` +
      `${department} bölümü kapsamındaki mezun mentör ve burs/staj koordinasyon ekibimiz talebinizi inceleyip en kısa sürede sizinle iletişime geçecektir.\n\nBaşarılar dileriz,\nBy Us For Us Alumni Portal Ekibi`;
  } else if (isAnnouncement) {
    category = 'community_announcement';
    extractedData = {
      title: String(subject || 'Topluluk Duyurusu').trim(),
      content: String(body || '').trim()
    };
    autoReplyDraft =
      `Merhaba,\n\n"${extractedData.title}" başlıklı topluluk duyurunuz/etkinlik bildiriminiz alınmıştır. ` +
      `Duyuru taslak (draft) olarak sisteme eklendi; inceleme sonrası Duyurular sayfamızda yayınlanacaktır.\n\nSaygılarımızla,\nBy Us For Us Alumni Portal Ekibi`;
  } else {
    category = 'general_inquiry';
    extractedData = {
      summary: summarize(body)
    };
    autoReplyDraft =
      `Merhaba,\n\n"${subject}" konulu mesajınız bize ulaştı. ` +
      `By Us For Us Alumni Portal ekibimiz sorunuzu inceleyip en kısa sürede size dönüş yapacaktır.\n\nSaygılarımızla,\nBy Us For Us Alumni Portal Ekibi`;
  }

  return {
    provider: 'gemini-fallback-local',
    model: 'rule-based-fallback',
    fallback: true,
    fallbackReason: 'GEMINI_API_KEY is not configured; local rule-based classifier used.',
    receivedAt: receivedAt || new Date().toISOString(),
    sender,
    category,
    extractedData,
    autoReplyDraft
  };
}

/**
 * Classifies an inbound email using Google Gemini REST API (generativelanguage.googleapis.com).
 */
async function classifyInboundEmail({ sender, subject, body, receivedAt }) {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.AI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || process.env.AI_MODEL || 'gemini-3.5-flash-lite').trim();
  const timestamp = receivedAt || new Date().toISOString();

  if (!apiKey) {
    return fallbackClassify({ sender, subject, body, receivedAt: timestamp });
  }

  const prompt = [
    'You are an intelligent inbound email classifier for the "By Us For Us" University Alumni Tracking System.',
    'Classify the inbound email into EXACTLY ONE of these 4 categories:',
    '1. "job_or_internship_offer" -> extractedData MUST contain: { "title", "company", "workMode" ("remote"|"hybrid"|"onsite"), "summary" }',
    '2. "student_support_request" -> extractedData MUST contain: { "supportType" ("internship"|"scholarship"|"mentorship"|"general_support"), "department", "summary" }',
    '3. "community_announcement"  -> extractedData MUST contain: { "title", "content" }',
    '4. "general_inquiry"         -> extractedData MUST contain: { "summary" }',
    '',
    'Also produce a polite, helpful Turkish email reply in "autoReplyDraft".',
    'Respond ONLY with a valid JSON object matching:',
    '{"category":"...","extractedData":{...},"autoReplyDraft":"..."}',
    '',
    `Sender: ${sender}`,
    `ReceivedAt: ${timestamp}`,
    `Subject: ${subject}`,
    `Body: ${body}`
  ].join('\n');

  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini API HTTP ${response.status}: ${errText.slice(0, 200)}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Gemini API returned empty content.');
    }

    const parsed = JSON.parse(rawText);
    const category = VALID_CATEGORIES.includes(parsed.category) ? parsed.category : 'general_inquiry';

    return {
      provider: 'google-gemini-api',
      model,
      fallback: false,
      receivedAt: timestamp,
      sender,
      category,
      extractedData: parsed.extractedData || { summary: summarize(body) },
      autoReplyDraft: parsed.autoReplyDraft || 'Mesajınız için teşekkür ederiz. En kısa sürede dönüş yapacağız.'
    };
  } catch (err) {
    console.warn('[GEMINI PROVIDER] Live API call failed, switching to fallback:', err.message);
    const fb = fallbackClassify({ sender, subject, body, receivedAt: timestamp });
    fb.fallbackReason = `Gemini API error: ${err.message}`;
    return fb;
  }
}

module.exports = {
  classifyInboundEmail,
  VALID_CATEGORIES
};
