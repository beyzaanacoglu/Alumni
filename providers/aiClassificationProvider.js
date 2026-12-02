/**
 * AI / LLM Classification Provider
 * Classifies incoming alumni/student emails and requests into structured JSON
 * with a suggested reply draft.
 *
 * - If AI_API_KEY is configured, calls Gemini REST API (or custom AI_API_URL).
 * - If AI_API_KEY is missing, uses a deterministic rule-based fallback classifier
 *   so the flow works reliably in local development and grading without paid keys.
 */

function fallbackClassify({ subject = '', body = '' }) {
  const text = `${subject} ${body}`.toLowerCase();

  let category = 'general_inquiry';
  let targetTeam = 'Community Support';
  let priority = 'normal';
  let suggestedReply =
    'Merhaba, mesajınız için teşekkür ederiz. By Us For Us Alumni Portal ekibi talebinizi inceleyip en kısa sürede dönüş yapacaktır.';

  if (/staj|iş|job|career|kariyer|cv|başvuru|application|intern/.test(text)) {
    category = 'career_opportunity';
    targetTeam = 'Career & Job Postings Team';
    priority = 'high';
    suggestedReply =
      'Merhaba, kariyer ve iş/staj talebiniz alınmıştır. Portalımızdaki İş İlanları (/Alumni/jobs) bölümünden güncel ilanlara göz atabilir, detaylar için Kariyer Ekibimizden dönüş bekleyebilirsiniz.';
  } else if (/burs|scholarship|destek|aid|grant/.test(text)) {
    category = 'scholarship_request';
    targetTeam = 'Scholarship & Academic Committee';
    priority = 'high';
    suggestedReply =
      'Merhaba, burs ve destek talebiniz ilgili komiteye iletilmiştir. Gerekli belgeler ve takvim hakkında tarafınıza e-posta ile bilgi verilecektir.';
  } else if (/mentör|mentor|danışman|tavsiye|guidance/.test(text)) {
    category = 'mentorship_request';
    targetTeam = 'Mentorship Coordination';
    priority = 'normal';
    suggestedReply =
      'Merhaba, mentörlük talebiniz kaydedildi. Alanınıza uygun mezun mentörlerimizle eşleştirme sürecini başlatıyoruz.';
  } else if (/şifre|password|giriş|login|hesap|account|erişim|hata|bug/.test(text)) {
    category = 'technical_support';
    targetTeam = 'Platform Admin / Technical Support';
    priority = 'urgent';
    suggestedReply =
      'Merhaba, hesap/erişim sorununuz teknik ekibimize öncelikli olarak iletildi. Şifre yenileme için /Alumni/forgot-password sayfasını da kullanabilirsiniz.';
  } else if (/duyuru|etkinlik|event|summit|buluşma|workshop/.test(text)) {
    category = 'event_announcement';
    targetTeam = 'Announcements & Events Team';
    priority = 'normal';
    suggestedReply =
      'Merhaba, etkinlik/duyuru bildiriminiz alınmıştır. İnceleme sonrası Duyurular (/Alumni/announcements) bölümünde yayınlanacaktır.';
  }

  let sentiment = 'neutral';
  if (/acil|urgent|hata|sorun|çalışmıyor|şikayet|problem/.test(text)) {
    sentiment = 'negative';
  } else if (/teşekkür|harika|memnun|sevindim|great|thanks/.test(text)) {
    sentiment = 'positive';
  }

  const trimmedBody = String(body || subject || '').trim();
  const summary = trimmedBody.length > 140 ? `${trimmedBody.slice(0, 137)}...` : trimmedBody;

  return {
    provider: 'ai-fallback-classifier',
    simulated: true,
    classification: {
      category,
      priority,
      sentiment,
      targetTeam,
      summary: summary || 'No content provided.',
      suggestedReply
    }
  };
}

async function classify({ subject = '', body = '', senderEmail = '' }) {
  const apiKey = (process.env.AI_API_KEY || '').trim();
  const model = (process.env.AI_MODEL || 'gemini-2.0-flash').trim();

  if (!apiKey) {
    return fallbackClassify({ subject, body, senderEmail });
  }

  const prompt = [
    'You are an assistant for the "By Us For Us" University Alumni Portal.',
    'Classify the following incoming email/request and respond ONLY with valid JSON matching this schema:',
    '{"category":"career_opportunity|scholarship_request|mentorship_request|technical_support|event_announcement|general_inquiry","priority":"low|normal|high|urgent","sentiment":"positive|neutral|negative","targetTeam":"string","summary":"string","suggestedReply":"string"}',
    `Sender: ${senderEmail || 'unknown'}`,
    `Subject: ${subject}`,
    `Body: ${body}`
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' }
      })
    });

    if (!response.ok) {
      throw new Error(`AI API HTTP ${response.status}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = JSON.parse(rawText);

    return {
      provider: `gemini:${model}`,
      simulated: false,
      classification: parsed
    };
  } catch (err) {
    console.warn('[AI PROVIDER] Live API failed, falling back to local classifier:', err.message);
    const fallback = fallbackClassify({ subject, body, senderEmail });
    fallback.fallbackReason = err.message;
    return fallback;
  }
}

module.exports = {
  classify
};
