const http = require('http');
const fs = require('fs');
const path = require('path');
const { handleApiUserRoutes } = require('./routes/apiUserRoutes');
const { handleUserRoutes } = require('./routes/userRoutes');
const { handleApiAnnouncementRoutes } = require('./routes/apiAnnouncementRoutes');
const { handleAnnouncementRoutes } = require('./routes/announcementRoutes');
const { handleApiAlumniRoutes } = require('./routes/apiAlumniRoutes');
const { handleApiJobPostingRoutes } = require('./routes/apiJobPostingRoutes');
const { handleApiFeedRoutes } = require('./routes/apiFeedRoutes');
const { handleApiChatRoutes } = require('./routes/apiChatRoutes');
const { handleApiClassroomRoutes } = require('./routes/apiClassroomRoutes');
const { handleApiExternalServicesRoutes } = require('./routes/apiExternalServicesRoutes');
const { initDb, pool } = require('./config/db');
const requestLogger = require('./middlewares/requestLogger');
const errorHandler = require('./middlewares/errorHandler');
const {
  authMiddleware,
  requirePageAuth,
  setNoCacheHeaders,
  verifyToken
} = require('./middlewares/authMiddleware');
const {
  extractTokenFromRequest,
  revokeToken,
  buildClearAuthCookie
} = require('./config/auth');
const { guardian404Middleware } = require('./middlewares/guardian404Middleware');

const PORT = process.env.PORT || 3000;
const FALLBACK_PORT = 3000;

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

function sendText(res, statusCode, text) {
  res.writeHead(statusCode, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}

function getCookie(req, name) {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

async function requestHandler(req, res) {
  // Security Headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  requestLogger(req, res);

  try {
    const rawPath = decodeURIComponent(req.url.split('?')[0]);
    let cleanPath = rawPath.trim().replace(/\/+$/, '');
    if (!cleanPath) cleanPath = '/';

    // /Alumni prefix'ini normalize et
    let pathWithoutPrefix = cleanPath;
    if (pathWithoutPrefix.toLowerCase().startsWith('/alumni')) {
      pathWithoutPrefix = pathWithoutPrefix.slice(7);
      if (!pathWithoutPrefix) pathWithoutPrefix = '/';
    }

    // Enforce 401 on ALL protected /api/* routes (Login-First API Guard)
    const lowerPath = pathWithoutPrefix.toLowerCase();
    const isPublicAuthRoute =
      lowerPath === '/api/login' ||
      lowerPath === '/login' ||
      lowerPath === '/signin' ||
      lowerPath === '/api/register' ||
      lowerPath === '/register' ||
      lowerPath === '/api/logout' ||
      lowerPath === '/logout' ||
      lowerPath === '/api/auth/forgot-password' ||
      lowerPath === '/api/auth/reset-password' ||
      lowerPath === '/api/config/public' ||
      lowerPath === '/api/health' ||
      lowerPath === '/api-docs/openapi.json';

    if (lowerPath.startsWith('/api/') && !isPublicAuthRoute) {
      let passed = false;
      authMiddleware(req, res, () => { passed = true; });
      if (!passed) return;
    }

    // 0. External Services API Routes (/api/mail/test, /api/ai/classify-mail, /api/config/public)
    const isExternalServiceHandled = await handleApiExternalServicesRoutes(req, res, pathWithoutPrefix);
    if (isExternalServiceHandled) return;

    // 1. API User Routes (/api/users..., /api/login, /api/register, /api/logout, /api/auth/me)
    const isApiUserHandled = await handleApiUserRoutes(req, res, pathWithoutPrefix);
    if (isApiUserHandled) return;

    // 2. View User Routes (/users...) - Protected Page
    if (lowerPath === '/users' || lowerPath.startsWith('/users/')) {
      if (!requirePageAuth(req, res)) return;
      const isViewUserHandled = await handleUserRoutes(req, res, pathWithoutPrefix);
      if (isViewUserHandled) return;
    }

    // 3. API Announcement Routes (/api/announcements...)
    const isApiAnnouncementHandled = await handleApiAnnouncementRoutes(req, res, pathWithoutPrefix);
    if (isApiAnnouncementHandled) return;

    // 3b. API Alumni Routes (/api/alumni...)
    const isApiAlumniHandled = await handleApiAlumniRoutes(req, res, pathWithoutPrefix);
    if (isApiAlumniHandled) return;

    // 3c. API Job Posting Routes (/api/job-postings...)
    const isApiJobPostingHandled = await handleApiJobPostingRoutes(req, res, pathWithoutPrefix);
    if (isApiJobPostingHandled) return;

    // 3d. API Feed Routes (/api/feed...)
    const isApiFeedHandled = await handleApiFeedRoutes(req, res, pathWithoutPrefix);
    if (isApiFeedHandled) return;

    // 3e. API Chat Routes (/api/chat...)
    const isApiChatHandled = await handleApiChatRoutes(req, res, pathWithoutPrefix);
    if (isApiChatHandled) return;

    // 3f. API Classroom, Assignments, Tasks & Projects Routes (/api/classroom...)
    const isApiClassroomHandled = await handleApiClassroomRoutes(req, res, pathWithoutPrefix);
    if (isApiClassroomHandled) return;

    // 4. View Announcement Routes (/announcements...) - Protected Page
    if (lowerPath === '/announcements' || lowerPath.startsWith('/announcements/')) {
      if (!requirePageAuth(req, res)) return;
      const isViewAnnouncementHandled = await handleAnnouncementRoutes(req, res, pathWithoutPrefix);
      if (isViewAnnouncementHandled) return;
    }

  // 3. General GET Routes
  if (req.method === 'GET') {
    // 1. Ana Sayfa (Public Immersive Scroll Landing Page)
    if (pathWithoutPrefix === '/' || pathWithoutPrefix === '/index.html') {
      const htmlPath = path.join(__dirname, 'public', 'index.html');
      if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(htmlContent);
      }
      return sendText(res, 200, 'ok');
    }

    // 1p. Community Portal Dashboard (Protected Page)
    if (pathWithoutPrefix.toLowerCase() === '/portal' || pathWithoutPrefix.toLowerCase() === '/portal.html') {
      if (!requirePageAuth(req, res)) return;
      const htmlPath = path.join(__dirname, 'public', 'portal.html');
      if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(htmlContent);
      }
      return sendText(res, 404, 'Portal page not found.');
    }

    // 1a. Logout Page (sunucu tarafında token'ı iptal et + cookie temizle)
    if (pathWithoutPrefix.toLowerCase() === '/logout' || pathWithoutPrefix.toLowerCase() === '/logout.html') {
      const token = extractTokenFromRequest(req);
      if (token) revokeToken(token);
      res.setHeader('Set-Cookie', buildClearAuthCookie());
      setNoCacheHeaders(res);
      const htmlPath = path.join(__dirname, 'public', 'logout.html');
      if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(htmlContent);
      }
      res.writeHead(302, { Location: '/Alumni/login' });
      return res.end();
    }

    // 1b. Register Page (zaten giriş yaptıysa /Alumni/portal.html'e yönlendir)
    if (pathWithoutPrefix.toLowerCase() === '/register' || pathWithoutPrefix.toLowerCase() === '/register.html') {
      if (verifyToken(extractTokenFromRequest(req))) {
        res.writeHead(302, { Location: '/Alumni/portal.html' });
        return res.end();
      }
      setNoCacheHeaders(res);
      const htmlPath = path.join(__dirname, 'public', 'register.html');
      if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(htmlContent);
      }
      return sendText(res, 404, 'Register page not found.');
    }

    // 1c. Login / Sign In Page (zaten giriş yaptıysa /Alumni/portal.html'e yönlendir)
    if (pathWithoutPrefix.toLowerCase() === '/login' ||
        pathWithoutPrefix.toLowerCase() === '/login.html' ||
        pathWithoutPrefix.toLowerCase() === '/signin') {
      if (verifyToken(extractTokenFromRequest(req))) {
        res.writeHead(302, { Location: '/Alumni/portal.html' });
        return res.end();
      }
      setNoCacheHeaders(res);
      const htmlPath = path.join(__dirname, 'public', 'login.html');
      if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(htmlContent);
      }
      return sendText(res, 404, 'Login page not found.');
    }

    // 1d. Forgot Password Page (Public)
    if (pathWithoutPrefix.toLowerCase() === '/forgot-password' || pathWithoutPrefix.toLowerCase() === '/forgot-password.html') {
      setNoCacheHeaders(res);
      const htmlPath = path.join(__dirname, 'public', 'forgot-password.html');
      if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(htmlContent);
      }
      return sendText(res, 404, 'Forgot password page not found.');
    }

    // 1e. Reset Password Page (Public)
    if (pathWithoutPrefix.toLowerCase() === '/reset-password' || pathWithoutPrefix.toLowerCase() === '/reset-password.html') {
      setNoCacheHeaders(res);
      const htmlPath = path.join(__dirname, 'public', 'reset-password.html');
      if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(htmlContent);
      }
      return sendText(res, 404, 'Reset password page not found.');
    }

    // 2. Swagger / OpenAPI Spec JSON
    if (pathWithoutPrefix.toLowerCase() === '/api-docs/openapi.json' ||
        pathWithoutPrefix.toLowerCase() === '/openapi.json' ||
        pathWithoutPrefix.toLowerCase() === '/swagger.json') {
      const specPath = path.join(__dirname, 'docs', 'openapi.json');
      if (fs.existsSync(specPath)) {
        const specContent = fs.readFileSync(specPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(specContent);
      }
      return sendJson(res, 404, { error: 'OpenAPI specification not found.' });
    }

    // 3. Interactive Swagger UI
    if (pathWithoutPrefix.toLowerCase() === '/docs' ||
        pathWithoutPrefix.toLowerCase() === '/api-docs' ||
        pathWithoutPrefix.toLowerCase() === '/swagger' ||
        pathWithoutPrefix.toLowerCase() === '/swagger.html') {
      const swaggerHtmlPath = path.join(__dirname, 'public', 'swagger.html');
      if (fs.existsSync(swaggerHtmlPath)) {
        const swaggerContent = fs.readFileSync(swaggerHtmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(swaggerContent);
      }
      return sendText(res, 200, 'Swagger UI');
    }

    // 4. GET /api/health (Health check)
    if (pathWithoutPrefix.toLowerCase() === '/api/health') {
      let dbStatus = 'in-memory';
      if (pool) {
        try {
          await pool.query('SELECT 1');
          dbStatus = 'connected';
        } catch {
          dbStatus = 'disconnected';
        }
      }
      return sendJson(res, 200, {
        status: 'ok',
        message: 'API is running',
        uptimeSeconds: Math.round(process.uptime()),
        database: dbStatus,
        timestamp: new Date().toISOString()
      });
    }

    // 5. GET /jobs or /job-postings (İş İlanları ve Başvurular Sayfası - Protected)
    if (pathWithoutPrefix.toLowerCase() === '/jobs' ||
        pathWithoutPrefix.toLowerCase() === '/jobs/' ||
        pathWithoutPrefix.toLowerCase() === '/job-postings' ||
        pathWithoutPrefix.toLowerCase() === '/job-postings/' ||
        pathWithoutPrefix.toLowerCase() === '/jobs.html' ||
        pathWithoutPrefix.toLowerCase() === '/job-postings.html') {
      if (!requirePageAuth(req, res)) return;
      const htmlPath = path.join(__dirname, 'public', 'jobs.html');
      if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(htmlContent);
      }
      return sendText(res, 404, 'Jobs page not found.');
    }

    // 5b. GET /chat or /chat.html (LinkedIn-style 1-on-1 Direct Messaging - Protected)
    if (pathWithoutPrefix.toLowerCase() === '/chat' || pathWithoutPrefix.toLowerCase() === '/chat.html') {
      if (!requirePageAuth(req, res)) return;
      const htmlPath = path.join(__dirname, 'public', 'chat.html');
      if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(htmlContent);
      }
      return sendText(res, 404, 'Chat page not found.');
    }

    // 5c. GET /classroom or /classroom.html (Classroom, Assignments, Tasks & Student Projects - Protected)
    if (pathWithoutPrefix.toLowerCase() === '/classroom' || pathWithoutPrefix.toLowerCase() === '/classroom.html') {
      if (!requirePageAuth(req, res)) return;
      const htmlPath = path.join(__dirname, 'public', 'classroom.html');
      if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(htmlContent);
      }
      return sendText(res, 404, 'Classroom page not found.');
    }

    // 6. GET /about (About Page - Protected)
    if (pathWithoutPrefix.toLowerCase() === '/about' || pathWithoutPrefix.toLowerCase() === '/about.html') {
      if (!requirePageAuth(req, res)) return;
      const htmlPath = path.join(__dirname, 'public', 'about.html');
      if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(htmlContent);
      }
      return sendText(res, 200, 'Temporary about page');
    }

    // 4. GET /hello -> Hello, world!
    if (pathWithoutPrefix.toLowerCase() === '/hello') {
      return sendText(res, 200, 'Hello, world!');
    }

    // 5. GET /hello, {name} veya /hello/{name}
    const helloCommaMatch = pathWithoutPrefix.match(/^\/hello,\s*(.+)$/i);
    const helloSlashMatch = pathWithoutPrefix.match(/^\/hello\/([^\/]+)$/i);
    if (helloCommaMatch || helloSlashMatch) {
      const name = (helloCommaMatch ? helloCommaMatch[1] : helloSlashMatch[1]).trim();
      return sendText(res, 200, `Hello, ${name}!`);
    }

    // 6. Matematiksel İşlemler: /{operation}/{number1}/{number2}
    const segments = pathWithoutPrefix.split('/').filter(Boolean);
    if (segments.length === 3) {
      const [op, num1Str, num2Str] = segments;
      const num1 = parseFloat(num1Str);
      const num2 = parseFloat(num2Str);

      if (isNaN(num1) || isNaN(num2)) {
        return sendText(res, 400, 'Hata: Gecersiz sayi parametresi!');
      }

      let result;
      switch (op.toLowerCase()) {
        case 'sum':
        case 'add':
        case 'topla':
          result = num1 + num2;
          break;
        case 'sub':
        case 'subtract':
        case 'cikar':
          result = num1 - num2;
          break;
        case 'mul':
        case 'multiply':
        case 'carp':
          result = num1 * num2;
          break;
        case 'div':
        case 'divide':
        case 'bol':
          if (num2 === 0) {
            return sendText(res, 400, 'Hata: Sifira bolunemez!');
          }
          result = num1 / num2;
          break;
        default:
          return sendText(res, 404, 'Desteklenmeyen islem. Gecerli islemler: sum, sub, mul, div');
      }

      return sendText(res, 200, String(result));
    }

    // 5. Serve static assets (css, js, images, etc.)
    const staticExtensions = ['.html', '.css', '.js', '.png', '.jpg', '.jpeg', '.svg', '.json'];
    if (staticExtensions.some(ext => pathWithoutPrefix.toLowerCase().endsWith(ext))) {
      // Protect any other direct .html files (e.g., /users.html, /user-detail.html, /announcements.html)
      if (pathWithoutPrefix.toLowerCase().endsWith('.html')) {
        if (!requirePageAuth(req, res)) return;
      }
      const assetPath = path.join(__dirname, 'public', pathWithoutPrefix);
      if (fs.existsSync(assetPath)) {
        const ext = path.extname(assetPath).toLowerCase();
        const mimeMap = {
          '.html': 'text/html; charset=utf-8',
          '.css':  'text/css; charset=utf-8',
          '.js':   'application/javascript; charset=utf-8',
          '.png':  'image/png',
          '.jpg':  'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.svg':  'image/svg+xml',
          '.json': 'application/json; charset=utf-8'
        };
        const mime = mimeMap[ext] || 'application/octet-stream';
        const content = fs.readFileSync(assetPath);
        res.writeHead(200, { 'Content-Type': mime });
        return res.end(content);
      }
      return guardian404Middleware(req, res, pathWithoutPrefix);
    }

    // 404 Guardian Middleware
    return guardian404Middleware(req, res, pathWithoutPrefix);
  }

  // Unhandled routes on other HTTP methods -> 404 Guardian
  return guardian404Middleware(req, res, pathWithoutPrefix);
  } catch (err) {
    return errorHandler(err, req, res);
  }
}

const server = http.createServer(requestHandler);

async function start() {
  await initDb();

  server.listen(PORT, '0.0.0.0', () => {
    const base = PORT === 80 ? 'http://localhost' : 'http://localhost:' + PORT;
    console.log('Server running on ' + base + '/Alumni');
  }).on('error', (err) => {
    if ((err.code === 'EACCES' || err.code === 'EADDRINUSE') && PORT === 80) {
      console.log('Port 80 kullanılamadı (' + err.code + '), port ' + FALLBACK_PORT + ' deneniyor...');
      server.listen(FALLBACK_PORT, '0.0.0.0', () => {
        console.log('Server running on http://localhost:' + FALLBACK_PORT + '/Alumni');
      });
    } else {
      console.error(err);
    }
  });
}

start();
