const { verifyToken, extractTokenFromRequest } = require('../config/auth');
const userRepository = require('../repositories/userRepository');

function hydrateUserFromPayload(payload) {
  const dbUser = userRepository.findById(payload.id);
  if (dbUser) {
    const safe = userRepository.sanitizeUser(dbUser);
    return {
      id: safe.id,
      name: safe.name,
      email: safe.email,
      role: safe.role,
      isAdmin: safe.isAdmin,
      isAdminTeacher: safe.isAdminTeacher,
      adminTitle: safe.adminTitle,
      profile: safe.profile || {}
    };
  }
  const role = payload.role === 'admin' ? 'teacher' : (payload.role || 'student');
  const isAdminTeacher = Boolean(payload.isAdminTeacher);
  const isAdmin = Boolean(payload.isAdmin || isAdminTeacher || payload.role === 'admin');
  return {
    id: payload.id,
    name: payload.name,
    email: payload.email,
    role,
    isAdmin,
    isAdminTeacher,
    adminTitle: isAdminTeacher ? 'Admin Teacher' : (isAdmin && role === 'student' ? 'Student Admin' : (isAdmin ? 'Admin' : null)),
    profile: {}
  };
}

/**
 * Prevents browser caching / bfcache of protected pages so pressing Back after logout
 * cannot display authenticated content.
 */
function setNoCacheHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

/**
 * API Bouncer (401 Guard)
 * Reads token from Authorization: Bearer header OR HttpOnly authToken cookie.
 * Returns 401 JSON if missing/invalid/expired/revoked.
 */
function authMiddleware(req, res, next) {
  const token = extractTokenFromRequest(req);
  if (!token) {
    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({
      status: 401,
      error: 'Unauthorized',
      message: 'Authentication required. Please log in.'
    }));
  }

  const payload = verifyToken(token);
  if (!payload) {
    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({
      status: 401,
      error: 'Unauthorized',
      message: 'Invalid, expired, or revoked session token.'
    }));
  }

  req.user = {
    id: payload.id,
    name: payload.name,
    email: payload.email,
    role: payload.role || 'student'
  };

  if (typeof next === 'function') {
    return next();
  }
}

/**
 * HTML Page Bouncer (Login-First Guard)
 * Checks session cookie/token for protected HTML pages.
 * If unauthenticated, responds with 302 redirect to /Alumni/login?next=...
 * If authenticated, attaches req.user, applies strict no-cache headers, and returns true.
 */
function requirePageAuth(req, res) {
  const token = extractTokenFromRequest(req);
  const payload = verifyToken(token);
  if (!payload) {
    setNoCacheHeaders(res);
    const nextUrl = encodeURIComponent(req.url || '/Alumni');
    res.writeHead(302, { Location: `/Alumni/login?next=${nextUrl}` });
    res.end();
    return false;
  }

  req.user = {
    id: payload.id,
    name: payload.name,
    email: payload.email,
    role: payload.role || 'student'
  };
  setNoCacheHeaders(res);
  return true;
}

module.exports = {
  authMiddleware,
  requirePageAuth,
  setNoCacheHeaders,
  verifyToken
};
