/**
 * Frontend Session Guard & Logout Controller (Vanilla JS)
 * - Verifies active HttpOnly cookie session with GET /api/auth/me on load and on bfcache (Back button)
 * - Provides global window.logoutUser() calling POST /api/logout
 * - Ensures every protected page has a working "Çıkış Yap" button
 */
(function () {
  const BASE = window.location.pathname.toLowerCase().startsWith('/alumni') ? '/Alumni' : '';

  function redirectToLogin() {
    localStorage.removeItem('authToken');
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(`${BASE}/login?next=${next}`);
  }

  async function verifySession() {
    try {
      const headers = {};
      const localToken = localStorage.getItem('authToken');
      if (localToken) {
        headers['Authorization'] = `Bearer ${localToken}`;
      }
      const res = await fetch(`${BASE}/api/auth/me`, {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers
      });
      if (!res.ok) {
        redirectToLogin();
        return null;
      }
      const data = await res.json();
      if (!data || !data.authenticated) {
        redirectToLogin();
        return null;
      }
      window.__CURRENT_USER__ = data.user;
      const roleLabels = { student: 'Student', alumni: 'Alumni', graduate: 'Alumni', admin: 'Admin', guest: 'Guest' };
      const roleLabel = roleLabels[(data.user?.role || '').toLowerCase()] || (data.user?.role || 'Member');
      document.querySelectorAll('[data-portal-user-pill]').forEach((el) => {
        el.textContent = `${data.user?.name || data.user?.email || 'Member'} (${roleLabel})`;
      });
      return data.user;
    } catch {
      redirectToLogin();
      return null;
    }
  }

  async function logoutUser(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    try {
      const headers = { 'Content-Type': 'application/json' };
      const localToken = localStorage.getItem('authToken');
      if (localToken) {
        headers['Authorization'] = `Bearer ${localToken}`;
      }
      await fetch(`${BASE}/api/logout`, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers
      });
    } catch {
      // Proceed to clear local state and redirect even if network fails
    } finally {
      localStorage.removeItem('authToken');
      sessionStorage.clear();
      window.location.replace(`${BASE}/login`);
    }
  }

  window.logoutUser = logoutUser;

  function setupLogoutButtons() {
    const existingLinks = document.querySelectorAll('a[href*="logout"], [data-logout]');
    if (existingLinks.length > 0) {
      existingLinks.forEach((el) => {
        el.addEventListener('click', logoutUser);
      });
      return;
    }

    // Inject a clean "Çıkış Yap" button on pages that don't have one yet
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-logout', 'true');
    btn.title = 'Oturumu Kapat';
    btn.innerHTML = '<i class="ti ti-logout"></i> <span>Çıkış Yap</span>';
    btn.addEventListener('click', logoutUser);

    const navTarget =
      document.querySelector('.nav-links') ||
      document.querySelector('.nav-actions') ||
      document.querySelector('.nav-container') ||
      document.querySelector('nav');

    if (navTarget) {
      btn.style.cssText =
        'display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:10px;' +
        'border:1px solid rgba(225,29,72,0.25);background:rgba(225,29,72,0.08);color:#e11d48;' +
        'font-weight:600;font-size:0.85rem;cursor:pointer;transition:background 0.2s;';
      btn.onmouseenter = () => (btn.style.background = 'rgba(225,29,72,0.16)');
      btn.onmouseleave = () => (btn.style.background = 'rgba(225,29,72,0.08)');
      navTarget.appendChild(btn);
    } else {
      btn.style.cssText =
        'position:fixed;top:16px;right:16px;z-index:9999;display:inline-flex;align-items:center;gap:6px;' +
        'padding:8px 14px;border-radius:10px;border:1px solid rgba(225,29,72,0.3);' +
        'background:#fff;color:#e11d48;font-weight:600;font-size:0.85rem;cursor:pointer;' +
        'box-shadow:0 4px 12px rgba(0,0,0,0.1);';
      document.body.appendChild(btn);
    }
  }

  // Re-verify session if page is restored from browser Back/Forward cache (bfcache)
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      verifySession();
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    verifySession();
    setupLogoutButtons();
  });
})();
