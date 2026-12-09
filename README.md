<div align="center">

# 🎓 Alumni Tracking System (Node.js)

**The Alumni Tracking System helps a university stay connected with its graduates.**
It brings alumni records, community announcements and user accounts together in a single, well-organized application, so that contact details and career information remain accurate and easy to find.

<br/>

<a href="http://1wtv0y6wadiyygrishstvzmy.64.227.69.70.sslip.io"><img src="https://img.shields.io/badge/Live-Demo-10B981?style=flat-square&logo=vercel&logoColor=white" /></a>
<img src="https://img.shields.io/badge/Runtime-Node.js_20-339933?style=flat-square&logo=nodedotjs&logoColor=white" />
<img src="https://img.shields.io/badge/Database-PostgreSQL_16-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
<img src="https://img.shields.io/badge/API-OpenAPI_3.0-6BA539?style=flat-square&logo=openapiinitiative&logoColor=white" />
<img src="https://img.shields.io/badge/Deploy-Docker-2496ED?style=flat-square&logo=docker&logoColor=white" />
<img src="https://img.shields.io/badge/Frontend-HTML%2FCSS%2FJS-E34F26?style=flat-square&logo=html5&logoColor=white" />
<a href="brand.md"><img src="https://img.shields.io/badge/Brand-By_Us,_For_Us-0F766E?style=flat-square&logo=markdown&logoColor=white" /></a>
<a href="style-reference.md"><img src="https://img.shields.io/badge/Style_Reference-Steep-17191C?style=flat-square&logo=markdown&logoColor=white" /></a>

<br/><br/>

The project is a lightweight Node.js REST API with a simple web interface. It follows a clear layered structure (routes, controllers, models and repositories) and relies on the built-in `http` module instead of a web framework, which keeps the code easy to read, run and extend. It was developed for the *Web Programming* course in Management Information Systems (MIS).

</div>

<br/>

---

## 🌐 Live

- **Live:** http://1wtv0y6wadiyygrishstvzmy.64.227.69.70.sslip.io

---

## 🎨 Brand Identity & Design System

Platformun kurumsal kimliği, renk kodları, tipografi standartları, cam efekti (glassmorphism) ve UI mimarisi için aşağıdaki dokümanları inceleyebilirsiniz:

- 📘 [**`brand.md`**](brand.md) — By Us, For Us Marka ve Tasarım Kılavuzu
- 📙 [**`design.md`**](design.md) *(veya [**`style-reference.md`**](style-reference.md))* — Steep Editoryal Stil, Tasarım ve Token Referansı

> **By Us, For Us** — *"Rooted in the Past, Empowering the Future Together."*

---

<br/>
---

## 🛡️ Middleware Architecture & Centralized Logging System

Projemiz; kod tekrarlarını önlemek, istek doğrulamasını controller katmanından ayırmak ve merkezi hata yönetimini sağlamak amacıyla **Clean Architecture Middleware** yapısına geçirilmiştir.

`mermaid
flowchart LR
    Client([HTTP Request]) --> Logger[1. Request Logger]
    Logger --> JSON[2. JSON Body Parser]
    JSON --> Val[3. Body Validator]
    Val --> Ctrl[4. Controller / Use-Case]
    Ctrl --> Res([HTTP Response])
    Ctrl -. "next(err)" .-> ErrH[6. Central Error Handler]
    Val -. "400 Bad Request" .-> Res
    Ctrl -. "No Route Matched" .-> NF[5. Generic 404 Handler]
    NF --> ErrH
    ErrH --> FileLog[("logs/error.logs")]
    ErrH --> ErrRes([Structured Error Response])
`

### 1. Express Pipeline Sıralaması
Ana uygulama (pp.js / server.js) üzerinde ara yazılımlar şu sıralamayla çalıştırılır:
1. **equestLogger**: Gelen her isteğin HTTP metodunu, yolunu (path), istemci IP'sini ve yanıt süresini (ms) hesaplayıp konsola renkli basar.
2. **express.json()**: İstek gövdesini JSON formatında ayrıştırır.
3. **alidate(rules)**: Controller öncesinde zorunlu parametreleri denetler. Eksik varsa controller'a girmeden anında 400 Bad Request döner.
4. **Routes / Controllers**: İş mantığını çalıştırır, beklenmeyen durumlarda 
ext(err) fırlatır.
5. **
otFoundHandler**: Eşleşmeyen tüm geçersiz istekleri yakalar ve NotFoundError fırlatır.
6. **errorHandler**: Uygulamanın en sonunda tüm hataları yakalar, HTTP statüsünü belirler, logs/error.logs dosyasına kaydeder ve istemciye JSON/HTML döner.

---

### 2. Bileşenler ve Modüler Klasör Yapısı

`	ext
Alumni/
├── logs/
│   └── error.logs                  # Otomatik yazılan merkezi hata ve sistem kayıtları
├── middlewares/
│   ├── requestLogger.js            # İstek metodu, path ve süre loglayıcı
│   ├── bodyValidator.js            # Jenerik req.body doğrulama ara yazılımı
│   ├── notFoundHandler.js          # Geçersiz rotaları yakalayan 404 yöneticisi
│   └── errorHandler.js             # Merkezi hata yakalayıcı (Central Error Handler)
├── utils/
│   ├── errors.js                   # Custom HTTP Error sınıfları (NotFoundError, DuplicateError vb.)
│   └── fileLogger.js               # logs/error.logs dosyasına zaman damgalı yazıcı
├── app.js                          # Express pipeline sıralama yapılandırması
└── server.js                       # Sunucu başlatıcı ve veritabanı bağlantısı
`

---

### 3. Kullanım Örnekleri

#### A. Body Validation Middleware Kullanımı:
`javascript
const validate = require('./middlewares/bodyValidator');

// Zorunlu alanlar eksikse controller'a girmeden anında 400 döner
router.post('/api/users', validate({
  name: { required: true, type: 'string', min: 2 },
  email: { required: true, type: 'string' },
  role: { required: true, enum: ['student', 'alumni', 'admin'] }
}), userController.createUser);
`

#### B. Özel Hata Fırlatma (Central Error Handler):
`javascript
const { NotFoundError, DuplicateError } = require('./utils/errors');

if (!user) {
  return next(new NotFoundError('Kullanıcı bulunamadı.'));
}
if (emailExists) {
  return next(new DuplicateError('Bu e-posta adresi zaten kullanımda.'));
}
`

#### C. logs/error.logs Dosyasına Kaydedilen Örnek Format:
`	ext
--------------------------------------------------------------------------------
TIMESTAMP  : [2026-11-12T03:49:10.123Z]
STATUS     : 404
METHOD/URL : GET /api/bilinmeyen-rota
CLIENT IP  : 127.0.0.1
MESSAGE    : İstenen 'GET /api/bilinmeyen-rota' uç noktası veya kaynağı bu sunucuda tanımlı değildir.
STACKTRACE : NotFoundError: İstenen 'GET /api/bilinmeyen-rota' uç noktası...
--------------------------------------------------------------------------------
`


## ✨ Features

| Resource | Storage | API | Web pages |
|----------|---------|-----|-----------|
| Users | `data/users.json` (PBKDF2-hashed passwords) | `/api/users` | `/users` |
| Announcements | PostgreSQL (in-memory fallback) | `/api/announcements` | `/announcements` |
| Alumni | PostgreSQL (in-memory fallback) | `/api/alumni` | — |
| Job Postings | PostgreSQL (in-memory fallback) | `/api/job-postings` | — |

All resources support full CRUD (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`). Interactive API docs are served at `/docs` (OpenAPI 3.0, [`docs/openapi.json`](docs/openapi.json)).

> [!NOTE]
> The application now has JWT-based authentication. Protected endpoints require a valid `Bearer` token; unauthenticated requests receive **401** and unauthorized role access receives **403**.

---

## 🔐 Authentication & Authorization

### How It Works

```
POST /api/login  →  { email, password }  →  { token: "<JWT>" }
```

The JWT payload contains:

```json
{
  "id": "user-id",
  "email": "user@example.com",
  "name": "Full Name",
  "role": "guest | graduate | admin",
  "exp": 1234567890
}
```

The token is stored in the browser via `localStorage.setItem('authToken', token)` and sent on every protected request:

```
Authorization: Bearer <token>
```

---

### Auth Middleware (`middlewares/authMiddleware.js`)

The **Bouncer** middleware runs before every `/api/*` route:

| Step | Condition | Result |
|------|-----------|--------|
| 1 | `Authorization` header missing or not `Bearer` format | **401** – *"I do not know who you are"* |
| 2 | Token invalid / expired / tampered | **401** – *"Invalid or expired token"* |
| 3 | Token valid | Attaches `req.user = { id, email, role }` and calls `next()` |

> [!IMPORTANT]
> The middleware only handles **authentication (401)**. Role and ownership checks (403) are handled inside each route handler.

---

### Roles & Permissions

| Role | Description | Key Permissions |
|------|-------------|-----------------|
| `guest` | Unauthenticated visitor | View public pages, login, register |
| `graduate` | Authenticated alumni/student | Post Alumni Stories, view jobs, edit own profile |
| `admin` | Platform administrator | Full CRUD on all resources, user management |

```
guest     → can NOT post Alumni Story  → 403 from /api/alumni/stories
graduate  → CAN post Alumni Story      → 201
admin     → CAN post Alumni Story      → 201
```

---

### Dynamic Navigation (Frontend)

`public/userInfoRenderer.js` reads the JWT on every page load and updates the UI:

- **Avatar initials** (e.g. "BA" for Beyza Anacoğlu)
- **Role icon** – `ti-user` (guest) / `ti-graduation-cap` (graduate) / `ti-shield-lock` (admin)
- **Role label** – e.g. *Graduate • Management Information Systems*
- **Role-specific feature icons** – guest sees Login/Register; graduate sees Job Postings/Profile; admin sees Admin Panel/User Management/Analytics
- **Alumni Story button** – visible only for `graduate` and `admin`

`public/menuConfig.js` defines which menu items each role can see:

```js
{ label: 'Alumni Story', path: '/Alumni/createStory.html', roles: ['graduate', 'admin'] }
{ label: 'Yönetim',      path: '/Alumni/admin.html',       roles: ['admin'] }
{ label: 'Giriş Yap',    path: '/Alumni/login.html',       roles: ['guest'] }
```

---

### Status Codes

| Code | Meaning |
|------|---------|
| **200** | Authenticated + authorized, operation successful |
| **201** | Authenticated + authorized, resource created |
| **401** | Token missing / invalid / expired |
| **403** | Authenticated but insufficient role or trying to access another user's resource |

---

### Environment Variable

| Variable | Default | Description |
|----------|---------|-------------|
| `JWT_SECRET` | `CHANGE_ME_IN_PROD` | Secret key for signing/verifying JWTs – **must be changed in production** |

<br/>

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| Runtime | Node.js 20 (built-in `http` module, no web framework) |
| Database | PostgreSQL 16 via `pg`; JSON file for users |
| Frontend | Static HTML/CSS/JavaScript, Swagger UI |
| Docs | OpenAPI 3.0, [`ddd.md`](ddd.md), [`docs/ddd.md`](docs/ddd.md) |
| Deployment | Docker, Docker Compose |

<br/>

## 📁 Project Structure

```text
Alumni/
├── server.js               # Entry point and top-level router
├── config/
│   ├── auth.js             # Signed session tokens, HttpOnly cookies, revocation store
│   └── db.js               # PostgreSQL pool and startup schema init
├── routes/                 # URL -> controller dispatch
├── middlewares/            # Auth (401), Role/Ownership (403), Logger, 404/5xx Guardians
├── controllers/            # Validation, HTTP status mapping (API + HTML views)
├── services/               # Business-level external service orchestration (mail, captcha, AI)
├── providers/              # Low-level external API clients (Mailtrap, Google reCAPTCHA, AI)
├── models/                 # Entities and business rules
├── repositories/           # Persistence (userRepository, alumniRepository)
├── data/
│   ├── users.json          # User store (PBKDF2 password hashes + reset token hashes)
│   ├── migrations/         # Schema migrations
│   ├── factories/          # Fake data generators
│   ├── seeders/            # Sample data
│   └── migrate.js          # Migration / seed CLI
├── public/                 # HTML views, authGuard.js, forgot/reset password & Swagger UI
├── docs/                   # OpenAPI spec and data design document
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## 🏛️ Application Layers

The application follows a strict layered architecture separating HTTP transport, security guards, domain rules, persistence, and outbound external services:

```mermaid
flowchart TD
    Client([Browser / API Client]) --> Server[server.js • Entry Point & Prefix /Alumni]
    Server --> MW[Middlewares Layer • Logger, Auth 401, Role 403, 404/5xx Guardians]
    MW --> Routes[Routes Layer • routes/]
    Routes --> Ctrl[Controllers Layer • controllers/]

    Ctrl --> Models[Domain Layer • models/]
    Models --> Repo[Repositories Layer • repositories/]
    Repo --> DB[(Storage • PostgreSQL / data/users.json)]

    Ctrl --> Services[Services Layer • services/]
    Services --> Providers[Out Services / Providers • providers/]
    Providers --> ExtAPIs((External APIs • Mailtrap, reCAPTCHA, Gemini AI))
```

| Layer | Folder / Files | Responsibility |
|-------|----------------|----------------|
| **Entry & Routing** | `server.js`, `routes/` | Normalizes `/Alumni` prefix, dispatches HTTP requests to controllers. Contains no business logic. |
| **Middlewares** | `middlewares/` | Cross-cutting concerns: `requestLogger`, `authMiddleware` (`401`), `roleMiddleware` (`403`), `bodyValidator` (`400`), `guardian404Middleware` (`404`), and `errorHandler` (`5xx` + `logs/error.log`). |
| **Controllers** | `controllers/` | Parses requests, coordinates models/services, maps domain results to HTTP status codes & HTML/JSON responses. |
| **Services** | `services/` | Business-level orchestration for external capabilities (`mailService`, `captchaService`, `mailClassificationService`). |
| **Out Services (Providers)** | `providers/` | Thin HTTP adapters encapsulating third-party APIs (`mailtrapProvider`, `recaptchaProvider`, `aiClassificationProvider`). Easily swappable without touching controllers. |
| **Domain Models** | `models/` | Entities, aggregate invariants, and data sanitization (ensures `passwordHash` is never exposed). |
| **Repositories** | `repositories/` | Persistence abstraction over PostgreSQL (`pg`) and local JSON files (`data/users.json`, `data/feed.json`). |
| **Presentation** | `public/` | Vanilla HTML/CSS/JS views (`login`, `register`, `forgot-password`, `reset-password`, `index`, `jobs`, `users`, `announcements`), `authGuard.js`, `userInfoRenderer.js`. |

See [ddd.md](ddd.md) for the full Domain-Driven Design mapping.

---

## 🌐 Out Services & Mailing (`services/` & `providers/`)

All outbound external service calls follow the **`Controller → Service → Provider → External API`** pipeline so third-party integrations remain isolated, testable, and replaceable:

```mermaid
flowchart LR
    C[Controller] --> MS[mailService] --> MP[mailtrapProvider] --> MT((Mailtrap HTTP API))
    C --> CS[captchaService] --> RP[recaptchaProvider] --> RC((Google reCAPTCHA v2))
    C --> AS[mailClassificationService] --> AP[geminiClassificationProvider] --> AI((Google Gemini API / Fallback))
```

| Out Service | Service (`services/`) | Provider (`providers/`) | External API & Behavior |
|-------------|-----------------------|-------------------------|-------------------------|
| **Mailing (Mailtrap)** | `mailService.js` | `mailtrapProvider.js` | Sends Welcome, 15-min Password Reset, and Admin Test emails via **Mailtrap HTTP API** (`sandbox` or `live` mode via `MAILTRAP_MODE`; zero npm dependencies; console fallback if keys are empty). |
| **Bot Protection (reCAPTCHA)** | `captchaService.js` | `recaptchaProvider.js` | Verifies **Google reCAPTCHA v2** tokens via `google.com/recaptcha/api/siteverify` on `register`, `forgot-password`, and `reset-password` (flexible dev-bypass when `RECAPTCHA_ENABLED=false`). |
| **AI Inbound Email Classifier (Gemini)** | `mailClassificationService.js` | `geminiClassificationProvider.js` | Classifies inbound emails (`sender`, `subject`, `body`, `receivedAt`) into 4 categories (`job_or_internship_offer`, `student_support_request`, `community_announcement`, `general_inquiry`), generates `autoReplyDraft`, and auto-creates `draft` JobPosting / Announcement records via **Google Gemini REST API** (`generativelanguage.googleapis.com`; local rule-based fallback when `GEMINI_API_KEY` is empty). |

### Mailing & Out-Service Endpoints

| Action | Endpoint | Access | Details |
|--------|----------|--------|---------|
| Register Welcome Mail | `POST /Alumni/api/register` | Public | Verifies reCAPTCHA v2, creates account, sends welcome email from `noreply@byusforus.edu`. |
| Request Password Reset | `POST /Alumni/api/auth/forgot-password` | Public | Verifies reCAPTCHA v2, generates 32-byte reset token (stored as SHA-256 hash, **15-min TTL**), emails reset link (`${APP_BASE_URL}/reset-password?token=...`). UI: `/Alumni/forgot-password`. |
| Confirm Password Reset | `POST /Alumni/api/auth/reset-password` | Public | Verifies token hash, 15-min expiry, and reCAPTCHA v2; updates PBKDF2 password hash and invalidates token. UI: `/Alumni/reset-password`. |
| Admin Test Email | `POST /Alumni/api/mail/test` | **Admin only** (`401`/`403`) | Sends a Mailtrap test email to `{ "to": "..." }`. Also available as the **Admin • Mailtrap Test** card on `/Alumni`. |
| Public Captcha Config | `GET /Alumni/api/config/public` | Public | Exposes non-sensitive `{ recaptchaEnabled, recaptchaSiteKey }` for frontend widget rendering. |
| Gemini Inbound Email Classifier | `POST /Alumni/api/inbound-emails/classify` | Authenticated | Validates `{ sender, subject, body, receivedAt? }`, classifies into 4 domain categories, generates `autoReplyDraft`, and creates a `draft` JobPosting/Announcement when applicable (`201 Created` / `200 OK`). Also available in the **Admin • Gemini AI Sınıflandırıcı** card on `/Alumni`. |

### Out-Service Environment Variables (`.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `APP_BASE_URL` | `http://localhost:3000/Alumni` | Base URL used inside password reset & welcome links |
| `MAILTRAP_MODE` | `sandbox` | `sandbox` (Email Testing) or `live` (Email Sending) |
| `MAILTRAP_API_TOKEN` | *(empty — dev simulation)* | Mailtrap HTTP API Bearer token |
| `MAILTRAP_INBOX_ID` | *(empty — dev simulation)* | Mailtrap Sandbox numeric Inbox ID (required in `sandbox` mode) |
| `MAIL_FROM_EMAIL` | `noreply@byusforus.edu` | Default sender email address |
| `MAIL_FROM_NAME` | `By Us For Us Alumni Portal` | Default sender display name |
| `RECAPTCHA_ENABLED` | `false` | Set `true` to enforce Google reCAPTCHA v2 on register & reset flows |
| `RECAPTCHA_SITE_KEY` | *(empty)* | Google reCAPTCHA v2 public site key |
| `RECAPTCHA_SECRET_KEY` | *(empty)* | Google reCAPTCHA v2 secret key |
| `GEMINI_API_KEY` | *(empty — local fallback)* | Google AI Studio Gemini API key for live inbound email classification |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Google Gemini model identifier |

Run with `.env` loaded:
```bash
node --env-file=.env server.js
```

<br/>

## 🚀 Getting Started

### Option A — Docker (recommended)

```bash
cp .env.example .env        # optional; built-in dev defaults are used if values are empty
docker compose up --build
```

> **App:** http://localhost:3000/Alumni · **PostgreSQL:** `localhost:5432`

### Option B — Local

Requires Node.js 20+.

```bash
npm install
npm start                   # no DB_HOST set -> in-memory / JSON storage
```

To use PostgreSQL, copy `.env.example` to `.env`, fill in the `DB_*` values and start with `node --env-file=.env server.js`. The server listens on port 80 by default and falls back to 3000; set `PORT` to override.

<br/>

## 🗄️ Database Commands

Require `DB_HOST` to be configured.

| Command | Action |
|---------|--------|
| `npm run migrate` | Create the `alumni` table |
| `npm run seed` | Insert sample alumni (3 fixed + 12 generated, idempotent) |
| `npm run db:fresh` | Drop, recreate and seed |
| `npm run migrate:down` | Drop the `alumni` table |

The server also creates the `announcements` and `alumni` tables on startup if they do not exist.

<br/>

## 📡 API Overview

Base path: `/api` (an optional `/Alumni` prefix is accepted).

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET / POST | `/api/users` | List / create users |
| GET / PUT / PATCH / DELETE | `/api/users/{id}` | Read / replace / update / delete a user |
| GET / POST | `/api/announcements` | List / create announcements |
| GET / PUT / PATCH / DELETE | `/api/announcements/{id}` | Manage an announcement |
| GET / POST | `/api/alumni` | List (filters: `department`, `graduationYear`, `city`, `search`) / create |
| GET / PUT / PATCH / DELETE | `/api/alumni/{id}` | Manage an alumni record |
| GET / POST | `/api/job-postings` | List (filters: `status`, `employmentType`, `workMode`, `city`, `search`) / create |
| GET / PUT / PATCH / DELETE | `/api/job-postings/{id}` | Read / replace / update / delete job posting |
| GET / POST | `/api/job-postings/{id}/applications` | List internal applications / apply |
| PATCH / DELETE | `/api/job-postings/{id}/applications/{appId}` | Update status (`submitted`, `reviewing`, `accepted`, `rejected`) / remove |

Status codes: `200`, `201`, `204`, `400` (validation), `404`, `409` (duplicate email), `500`.

**Example:**

```bash
curl -X POST http://localhost:3000/api/alumni \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Ayse","lastName":"Yilmaz","email":"ayse@example.com","graduationYear":2018,"department":"MIS"}'
```

<br/>

## ⚙️ Configuration

See [`.env.example`](.env.example) for all variables: `PORT`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `POSTGRES_*`, `POSTGRES_HOST_PORT`, `APP_HOST_PORT`.

<br/>

## 📄 License

Educational project for the MIS Web Programming course.

<br/>

---

<br/>

## 👤 Author

<div align="center">

Developed with ❤️ as a **Course Project** for the **Web Programming** course.

**Fall 2026 · 3rd Year · Management Information Systems (MIS)**

</div>

<br/>

---

<br/>
---

## 🛡️ Middleware Architecture & Centralized Logging System

Projemiz; kod tekrarlarını önlemek, istek doğrulamasını controller katmanından ayırmak ve merkezi hata yönetimini sağlamak amacıyla **Clean Architecture Middleware** yapısına geçirilmiştir.

`mermaid
flowchart LR
    Client([HTTP Request]) --> Logger[1. Request Logger]
    Logger --> JSON[2. JSON Body Parser]
    JSON --> Val[3. Body Validator]
    Val --> Ctrl[4. Controller / Use-Case]
    Ctrl --> Res([HTTP Response])
    Ctrl -. "next(err)" .-> ErrH[6. Central Error Handler]
    Val -. "400 Bad Request" .-> Res
    Ctrl -. "No Route Matched" .-> NF[5. Generic 404 Handler]
    NF --> ErrH
    ErrH --> FileLog[("logs/error.logs")]
    ErrH --> ErrRes([Structured Error Response])
`

### 1. Express Pipeline Sıralaması
Ana uygulama (pp.js / server.js) üzerinde ara yazılımlar şu sıralamayla çalıştırılır:
1. **equestLogger**: Gelen her isteğin HTTP metodunu, yolunu (path), istemci IP'sini ve yanıt süresini (ms) hesaplayıp konsola renkli basar.
2. **express.json()**: İstek gövdesini JSON formatında ayrıştırır.
3. **alidate(rules)**: Controller öncesinde zorunlu parametreleri denetler. Eksik varsa controller'a girmeden anında 400 Bad Request döner.
4. **Routes / Controllers**: İş mantığını çalıştırır, beklenmeyen durumlarda 
ext(err) fırlatır.
5. **
otFoundHandler**: Eşleşmeyen tüm geçersiz istekleri yakalar ve NotFoundError fırlatır.
6. **errorHandler**: Uygulamanın en sonunda tüm hataları yakalar, HTTP statüsünü belirler, logs/error.logs dosyasına kaydeder ve istemciye JSON/HTML döner.

---

### 2. Bileşenler ve Modüler Klasör Yapısı

`	ext
Alumni/
├── logs/
│   └── error.logs                  # Otomatik yazılan merkezi hata ve sistem kayıtları
├── middlewares/
│   ├── requestLogger.js            # İstek metodu, path ve süre loglayıcı
│   ├── bodyValidator.js            # Jenerik req.body doğrulama ara yazılımı
│   ├── notFoundHandler.js          # Geçersiz rotaları yakalayan 404 yöneticisi
│   └── errorHandler.js             # Merkezi hata yakalayıcı (Central Error Handler)
├── utils/
│   ├── errors.js                   # Custom HTTP Error sınıfları (NotFoundError, DuplicateError vb.)
│   └── fileLogger.js               # logs/error.logs dosyasına zaman damgalı yazıcı
├── app.js                          # Express pipeline sıralama yapılandırması
└── server.js                       # Sunucu başlatıcı ve veritabanı bağlantısı
`

---

### 3. Kullanım Örnekleri

#### A. Body Validation Middleware Kullanımı:
`javascript
const validate = require('./middlewares/bodyValidator');

// Zorunlu alanlar eksikse controller'a girmeden anında 400 döner
router.post('/api/users', validate({
  name: { required: true, type: 'string', min: 2 },
  email: { required: true, type: 'string' },
  role: { required: true, enum: ['student', 'alumni', 'admin'] }
}), userController.createUser);
`

#### B. Özel Hata Fırlatma (Central Error Handler):
`javascript
const { NotFoundError, DuplicateError } = require('./utils/errors');

if (!user) {
  return next(new NotFoundError('Kullanıcı bulunamadı.'));
}
if (emailExists) {
  return next(new DuplicateError('Bu e-posta adresi zaten kullanımda.'));
}
`

#### C. logs/error.logs Dosyasına Kaydedilen Örnek Format:
`	ext
--------------------------------------------------------------------------------
TIMESTAMP  : [2026-11-12T03:49:10.123Z]
STATUS     : 404
METHOD/URL : GET /api/bilinmeyen-rota
CLIENT IP  : 127.0.0.1
MESSAGE    : İstenen 'GET /api/bilinmeyen-rota' uç noktası veya kaynağı bu sunucuda tanımlı değildir.
STACKTRACE : NotFoundError: İstenen 'GET /api/bilinmeyen-rota' uç noktası...
--------------------------------------------------------------------------------
`


<div align="center">

<img src="https://img.shields.io/badge/Made_with-Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white" />
<img src="https://img.shields.io/badge/Powered_by-PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
<img src="https://img.shields.io/badge/Docs-Swagger_UI-85EA2D?style=flat-square&logo=swagger&logoColor=black" />
<img src="https://img.shields.io/badge/Deploy-Docker-2496ED?style=flat-square&logo=docker&logoColor=white" />

<br/><br/>

**✦ Alumni Tracking System** — *Keeping the bond between campus and career alive.*

<br/>

⭐ Star this repository if you find it useful!

**Repository:** https://github.com/beyzaanacoglu/Alumni.git
<br/>
A Laravel implementation of the same domain lives in [`AlumniLaravel`](../AlumniLaravel/).

</div>