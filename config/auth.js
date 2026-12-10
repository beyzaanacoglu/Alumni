const crypto = require('crypto');

const FALLBACK_SECRET = 'bufu-super-secret-key-2026';
const JWT_SECRET = process.env.JWT_SECRET || FALLBACK_SECRET;
const COOKIE_NAME = 'authToken';
const SESSION_MAX_AGE_SEC = 7 * 24 * 60 * 60; // 7 days

if (process.env.NODE_ENV === 'production' && JWT_SECRET === FALLBACK_SECRET) {
  console.warn('[SECURITY] Warning: Using fallback JWT_SECRET in production. Set JWT_SECRET in .env!');
}

/**
 * In-memory revoked token store (jti -> exp timestamp).
 * Ensures logged-out tokens cannot be replayed even before natural expiry.
 */
const revokedTokens = new Map();

function cleanupRevokedTokens() {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp && now > exp) {
      revokedTokens.delete(jti);
    }
  }
}

/**
 * Generates an HMAC-SHA256 signed session token (payloadB64.sigB64) with unique jti.
 */
function signToken(user, expiresInMs = SESSION_MAX_AGE_SEC * 1000) {
  const payload = {
    jti: crypto.randomBytes(16).toString('hex'),
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === 'admin' ? 'teacher' : (user.role || 'student'),
    isAdmin: Boolean(user.isAdmin || user.isAdminTeacher || user.role === 'admin'),
    isAdminTeacher: Boolean(user.isAdminTeacher),
    exp: Date.now() + expiresInMs
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 signed token, checks expiration and revocation list.
 * Returns decoded payload or null.
 */
function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (payload.exp && Date.now() > payload.exp) {
      return null;
    }
    if (payload.jti && revokedTokens.has(payload.jti)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Revokes an active token server-side so it cannot be reused after logout.
 */
function revokeToken(token) {
  const payload = verifyToken(token);
  if (payload && payload.jti) {
    revokedTokens.set(payload.jti, payload.exp || Date.now() + SESSION_MAX_AGE_SEC * 1000);
    cleanupRevokedTokens();
    return true;
  }
  return false;
}

/**
 * Parses a named cookie from req.headers.cookie.
 */
function getCookie(req, name = COOKIE_NAME) {
  const cookieHeader = req.headers && req.headers.cookie;
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) {
      try {
        return decodeURIComponent(v.join('='));
      } catch {
        return v.join('=');
      }
    }
  }
  return null;
}

/**
 * Extracts token from Authorization: Bearer header OR HttpOnly authToken cookie.
 */
function extractTokenFromRequest(req) {
  const authHeader = req.headers && req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return getCookie(req, COOKIE_NAME);
}

function buildAuthCookie(token) {
  const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SEC}${secureFlag}`;
}

function buildClearAuthCookie() {
  const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secureFlag}`;
}

module.exports = {
  JWT_SECRET,
  COOKIE_NAME,
  signToken,
  verifyToken,
  revokeToken,
  getCookie,
  extractTokenFromRequest,
  buildAuthCookie,
  buildClearAuthCookie
};
