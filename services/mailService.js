/**
 * Mail Service (Business Layer: Controller -> mailService -> mailtrapProvider)
 * Handles welcome emails, 15-minute password reset emails, and admin test emails.
 */

const mailtrapProvider = require('../providers/mailtrapProvider');

function getDefaultSender() {
  return {
    email: (process.env.MAIL_FROM_EMAIL || 'noreply@byusforus.edu').trim(),
    name: (process.env.MAIL_FROM_NAME || 'By Us For Us Alumni Portal').trim()
  };
}

function getAppBaseUrl() {
  return (process.env.APP_BASE_URL || 'http://localhost:3000/Alumni').replace(/\/+$/, '');
}

/**
 * Generic email sender delegating to the configured mail provider.
 */
async function sendEmail({ toEmail, toName = '', subject, text, html, category = 'General' }) {
  return mailtrapProvider.sendMail({
    from: getDefaultSender(),
    to: [{ email: toEmail, ...(toName ? { name: toName } : {}) }],
    subject,
    text,
    html,
    category
  });
}

/**
 * Sends a Welcome Email after successful user registration.
 */
async function sendWelcomeEmail(user) {
  const baseUrl = getAppBaseUrl();
  const loginUrl = `${baseUrl}/login`;
  const subject = 'Welcome to By Us For Us Alumni Portal!';
  const text = [
    `Merhaba ${user.name},`,
    '',
    'By Us For Us Alumni Portal ailesine hoş geldin!',
    `Rolün: ${user.role || 'student'}`,
    `Giriş yapmak için: ${loginUrl}`,
    '',
    'Sevgiler,',
    'By Us For Us Alumni Portal Ekibi'
  ].join('\n');

  const html = `
    <div style="font-family:Montserrat,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f8fafc;border-radius:14px;border:1px solid #e2e8f0;">
      <h2 style="color:#0f766e;margin-top:0;">By Us For Us • Hoş Geldin!</h2>
      <p style="color:#334155;">Merhaba <strong>${user.name}</strong>,</p>
      <p style="color:#334155;">By Us For Us Alumni Tracking System hesabın başarıyla oluşturuldu. Mezun ve öğrenci ağımıza katıldığın için mutluyuz.</p>
      <p style="color:#475569;font-size:14px;"><strong>Hesap Rolü:</strong> ${user.role || 'student'}</p>
      <p style="margin:24px 0;">
        <a href="${loginUrl}" style="background:#0f766e;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600;">Portala Giriş Yap</a>
      </p>
      <p style="color:#64748b;font-size:12px;">By Us For Us Alumni Portal — Rooted in the Past, Empowering the Future Together.</p>
    </div>
  `;

  return sendEmail({
    toEmail: user.email,
    toName: user.name,
    subject,
    text,
    html,
    category: 'Welcome'
  });
}

/**
 * Sends a Password Reset Email containing a 15-minute reset link.
 */
async function sendPasswordResetEmail(user, resetToken, expiresMinutes = 15) {
  const baseUrl = getAppBaseUrl();
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;
  const subject = 'Şifre Sıfırlama Talebi • By Us For Us Alumni Portal';
  const text = [
    `Merhaba ${user.name},`,
    '',
    'Hesabınız için bir şifre sıfırlama talebi aldık.',
    `Şifrenizi yenilemek için aşağıdaki bağlantıya tıklayın (bu bağlantı ${expiresMinutes} dakika geçerlidir):`,
    resetUrl,
    '',
    'Bu talebi siz oluşturmadıysanız bu e-postayı görmezden gelebilirsiniz.'
  ].join('\n');

  const html = `
    <div style="font-family:Montserrat,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f8fafc;border-radius:14px;border:1px solid #e2e8f0;">
      <h2 style="color:#0f766e;margin-top:0;">Şifre Sıfırlama Talebi</h2>
      <p style="color:#334155;">Merhaba <strong>${user.name}</strong>,</p>
      <p style="color:#334155;">Şifrenizi yenilemek için aşağıdaki butona tıklayın. Bu bağlantı <strong>${expiresMinutes} dakika</strong> boyunca geçerlidir.</p>
      <p style="margin:24px 0;">
        <a href="${resetUrl}" style="background:#0f766e;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600;">Şifremi Sıfırla</a>
      </p>
      <p style="color:#64748b;font-size:12px;word-break:break-all;">Buton çalışmazsa bağlantıyı kopyalayın: ${resetUrl}</p>
      <p style="color:#94a3b8;font-size:12px;">Bu isteği siz yapmadıysanız hesabınız güvendedir; bu e-postayı silebilirsiniz.</p>
    </div>
  `;

  return sendEmail({
    toEmail: user.email,
    toName: user.name,
    subject,
    text,
    html,
    category: 'Password Reset'
  });
}

/**
 * Sends a Mailtrap Test Email triggered by an Admin.
 */
async function sendTestEmail(toEmail, requestedBy = {}) {
  const timestamp = new Date().toISOString();
  const subject = 'Mailtrap Entegrasyon Testi • By Us For Us Alumni Portal';
  const text = [
    'Bu e-posta, By Us For Us Alumni Portal Mailtrap HTTP API entegrasyon testidir.',
    `Tetikleyen Admin: ${requestedBy.email || requestedBy.name || 'Admin'}`,
    `Zaman Damgası: ${timestamp}`
  ].join('\n');

  const html = `
    <div style="font-family:Montserrat,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f0fdfa;border-radius:14px;border:1px solid #99f6e4;">
      <h2 style="color:#0f766e;margin-top:0;">Mailtrap Test Maili Başarılı!</h2>
      <p style="color:#334155;">By Us For Us Alumni Portal <strong>Controller → Service → Provider</strong> e-posta hattı sorunsuz çalışıyor.</p>
      <p style="color:#475569;font-size:13px;"><strong>Tetikleyen:</strong> ${requestedBy.email || requestedBy.name || 'Admin'}<br/><strong>Zaman:</strong> ${timestamp}</p>
    </div>
  `;

  return sendEmail({
    toEmail,
    subject,
    text,
    html,
    category: 'Admin Test'
  });
}

module.exports = {
  sendEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendTestEmail
};
