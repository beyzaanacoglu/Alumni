// Dynamic injection of logged‑in user info into UI elements
function getPayload() {
  const raw = localStorage.getItem('authToken');
  if (!raw) return null;
  const parts = raw.split('.');
  // Supports both 2-part HMAC tokens (payload.sig) and 3-part JWTs (header.payload.sig)
  const payloadPart = parts.length === 2 ? parts[0] : parts.length === 3 ? parts[1] : null;
  if (!payloadPart) return null;
  try {
    let b64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4;
    if (pad) b64 += '='.repeat(4 - pad);
    const json = atob(b64);
    return JSON.parse(json);
  } catch (e) {
    return null;
  }
}

function populateUserInfo() {
  const payload = getPayload();
  if (!payload) return;
  const name = payload.name || payload.fullName || payload.email?.split('@')[0] || '';
  const role = payload.role || 'Guest';
  const department = payload.department || '';
  const roleMap = {
    guest: { icon: 'ti ti-ticket', label: 'Guest Visitor' },
    student: { icon: 'ti ti-school', label: 'Student' },
    teacher: { icon: 'ti ti-chalkboard', label: 'Teacher' },
    alumni: { icon: 'ti ti-award', label: 'Alumni' },
    graduate: { icon: 'ti ti-award', label: 'Alumni' },
    admin: { icon: 'ti ti-shield-lock', label: 'Administrator' }
  };

  const isAdminTeacher = Boolean(payload.isAdminTeacher);
  const isAdmin = Boolean(payload.isAdmin || isAdminTeacher || role.toLowerCase() === 'admin');

  // Name display
  const nameEl = document.getElementById('current-user-name');
  if (nameEl) nameEl.textContent = name;

  // Headline (primary role + admin title + department) with icon
  const headlineEl = document.getElementById('current-user-role-text');
  const iconEl = document.getElementById('current-user-role-icon');
  if (headlineEl) {
    const parts = [roleMap[role.toLowerCase()]?.label || role];
    if (isAdminTeacher) parts.push('⭐ Admin Teacher');
    else if (isAdmin && role.toLowerCase() === 'student') parts.push('🛡️ Student Admin');
    else if (isAdmin) parts.push('🛡️ Admin');
    if (department) parts.push(department);
    headlineEl.textContent = parts.join(' • ');
  }
  if (iconEl && roleMap[role.toLowerCase()]) {
    iconEl.className = roleMap[role.toLowerCase()].icon;
  }

  // Avatar initials
  const avatarEl = document.getElementById('current-user-avatar');
  if (avatarEl) {
    const initials = name.split(' ').map(p=>p[0].toUpperCase()).join('').slice(0,2);
    avatarEl.textContent = initials;
  }

  // Role‑specific feature icons
  const featuresContainer = document.getElementById('role-features');
  if (featuresContainer) {
    const featureMap = {
      guest: [
        {icon:'ti ti-login', label:'Login'},
        {icon:'ti ti-user-plus', label:'Register'}
      ],
      graduate: [
        {icon:'ti ti-briefcase', label:'Job Postings'},
        {icon:'ti ti-message', label:'Messages'},
        {icon:'ti ti-user', label:'Profile'}
      ],
      admin: [
        {icon:'ti ti-settings', label:'Admin Panel'},
        {icon:'ti ti-users', label:'User Management'},
        {icon:'ti ti-analytics', label:'Analytics'}
      ]
    };
    const feats = featureMap[role.toLowerCase()] || [];
    featuresContainer.innerHTML = feats.map(f=>`<div class="feature-item"><i class="${f.icon}"></i> ${f.label}</div>`).join('');
  }
  // Show Admin Mailtrap Test & Gemini AI Classifier panels for any admin (Admin Teacher or Student Admin)
  const adminMailCard = document.getElementById('admin-mail-test-card');
  const adminAiCard = document.getElementById('admin-ai-classify-card');
  if (isAdmin) {
    if (adminMailCard) {
      adminMailCard.style.display = 'block';
      const mailInput = document.getElementById('admin-test-mail-to');
      if (mailInput && !mailInput.value && payload.email) {
        mailInput.value = payload.email;
      }
    }
    if (adminAiCard) {
      adminAiCard.style.display = 'block';
    }
  }
}

async function runAdminAiClassify() {
  const sender = (document.getElementById('ai-inbound-sender')?.value || '').trim();
  const subject = (document.getElementById('ai-inbound-subject')?.value || '').trim();
  const body = (document.getElementById('ai-inbound-body')?.value || '').trim();
  const preview = document.getElementById('ai-inbound-preview');
  if (!preview) return;
  if (!sender || !subject || !body) {
    preview.style.display = 'block';
    preview.textContent = 'Lütfen gönderen, konu ve içerik alanlarını doldurun.';
    return;
  }
  const base = window.location.pathname.toLowerCase().startsWith('/alumni') ? '/Alumni' : '';
  preview.style.display = 'block';
  preview.textContent = 'Gemini ile sınıflandırılıyor...';
  try {
    const headers = { 'Content-Type': 'application/json' };
    const token = localStorage.getItem('authToken');
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${base}/api/inbound-emails/classify`, {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ sender, subject, body })
    });
    const data = await res.json();
    preview.textContent = JSON.stringify({
      category: data.category,
      provider: data.provider,
      fallback: data.fallback,
      extractedData: data.extractedData,
      draftCreated: Boolean(data.draftRecord?.created),
      autoReplyDraft: data.autoReplyDraft
    }, null, 2);
  } catch {
    preview.textContent = 'Sunucuya bağlanılamadı.';
  }
}
window.runAdminAiClassify = runAdminAiClassify;

async function sendAdminTestMail() {
  const input = document.getElementById('admin-test-mail-to');
  const statusEl = document.getElementById('admin-test-mail-status');
  const to = input ? input.value.trim() : '';
  if (!to) {
    if (statusEl) statusEl.textContent = 'Lütfen geçerli bir alıcı e-posta adresi girin.';
    return;
  }
  const base = window.location.pathname.toLowerCase().startsWith('/alumni') ? '/Alumni' : '';
  if (statusEl) statusEl.textContent = 'Gönderiliyor...';
  try {
    const headers = { 'Content-Type': 'application/json' };
    const token = localStorage.getItem('authToken');
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${base}/api/mail/test`, {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ to })
    });
    const data = await res.json();
    if (statusEl) {
      statusEl.style.color = res.ok ? '#0f766e' : '#e11d48';
      statusEl.textContent = res.ok ? (data.message || 'Test maili gönderildi.') : (data.error || 'Hata oluştu.');
    }
  } catch {
    if (statusEl) {
      statusEl.style.color = '#e11d48';
      statusEl.textContent = 'Sunucuya bağlanılamadı.';
    }
  }
}
window.sendAdminTestMail = sendAdminTestMail;

document.addEventListener('DOMContentLoaded', populateUserInfo);
