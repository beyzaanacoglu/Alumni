const crypto = require('crypto');
const UserModel = require('../models/userModel');
const userRepository = require('../repositories/userRepository');
const mailService = require('../services/mailService');
const captchaService = require('../services/captchaService');
const {
  signToken,
  revokeToken,
  extractTokenFromRequest,
  buildAuthCookie,
  buildClearAuthCookie
} = require('../config/auth');

const RESET_TOKEN_TTL_MINUTES = 15;

function generateAuthToken(user) {
  return signToken(user);
}

/**
 * Helper to parse request body as JSON
 */
function getRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 1e6) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', err => reject(err));
  });
}

/**
 * Helper to send JSON responses with status code
 */
function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

const ApiUserController = {
  /**
   * GET /api/users
   * Retrieves all users as a JSON array.
   */
  async getAllUsers(req, res) {
    try {
      const users = UserModel.getAllUsers();
      return sendJson(res, 200, users);
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error.' });
    }
  },

  /**
   * GET /api/users/:id
   * Retrieves a single user by ID.
   */
  async getUserById(req, res, id) {
    try {
      const user = UserModel.getUserById(id);
      if (!user) {
        return sendJson(res, 404, { error: 'User not found.' });
      }
      return sendJson(res, 200, user);
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error.' });
    }
  },

  /**
   * POST /api/users
   * Creates a new user after validating body and email uniqueness.
   */
  async createUser(req, res) {
    try {
      const rawBody = await getRequestBody(req);
      let parsed;
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch (jsonErr) {
        return sendJson(res, 400, { error: 'Invalid JSON format.' });
      }

      const { name, email, password } = parsed;

      // Required field validation
      if (!name || typeof name !== 'string' || !name.trim() ||
          !email || typeof email !== 'string' || !email.trim() ||
          !password || typeof password !== 'string' || !password.trim()) {
        return sendJson(res, 400, {
          error: "Validation failed: 'name', 'email', and 'password' are required."
        });
      }

      // Email format validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        return sendJson(res, 400, {
          error: 'Validation failed: Invalid email format.'
        });
      }

      // Duplicate email check
      const existingUser = UserModel.getUserByEmail(email.trim());
      if (existingUser) {
        return sendJson(res, 409, {
          error: 'Conflict: A user with this email already exists.'
        });
      }

      const createdUser = UserModel.createUser({
        name: name.trim(),
        email: email.trim(),
        password: password.trim()
      });

      return sendJson(res, 201, {
        id: createdUser.id,
        name: createdUser.name,
        email: createdUser.email,
        createdAt: createdUser.createdAt
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error.' });
    }
  },

  /**
   * PUT /api/users/:id
   * Fully updates an existing user.
   */
  async updateUser(req, res, id) {
    const targetUser = UserModel.getUserById(id);
    if (!targetUser) {
      return sendJson(res, 404, { error: 'User not found.' });
    }

    try {
      const rawBody = await getRequestBody(req);
      let parsed;
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch (jsonErr) {
        return sendJson(res, 400, { error: 'Invalid JSON format.' });
      }

      const { name, email, password } = parsed;

      // Required field validation for full update
      if (!name || typeof name !== 'string' || !name.trim() ||
          !email || typeof email !== 'string' || !email.trim() ||
          !password || typeof password !== 'string' || !password.trim()) {
        return sendJson(res, 400, {
          error: "Validation failed: 'name', 'email', and 'password' are required for a full update."
        });
      }

      // Email format validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        return sendJson(res, 400, {
          error: 'Validation failed: Invalid email format.'
        });
      }

      // Duplicate email check (excluding current user)
      const existingWithEmail = UserModel.getUserByEmail(email.trim());
      if (existingWithEmail && String(existingWithEmail.id) !== String(id)) {
        return sendJson(res, 409, {
          error: 'Conflict: Email is already used by another user.'
        });
      }

      const updatedUser = UserModel.updateUser(id, {
        name: name.trim(),
        email: email.trim(),
        password: password.trim()
      });

      return sendJson(res, 200, {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        createdAt: updatedUser.createdAt,
        updatedAt: updatedUser.updatedAt
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error.' });
    }
  },

  /**
   * PATCH /api/users/:id
   * Partially updates provided fields of a user.
   */
  async patchUser(req, res, id) {
    const targetUser = UserModel.getUserById(id);
    if (!targetUser) {
      return sendJson(res, 404, { error: 'User not found.' });
    }

    try {
      const rawBody = await getRequestBody(req);
      let parsed;
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch (jsonErr) {
        return sendJson(res, 400, { error: 'Invalid JSON format.' });
      }

      const { name, email, password } = parsed;

      if (name === undefined && email === undefined && password === undefined) {
        return sendJson(res, 400, {
          error: 'Validation failed: At least one field (name, email, or password) must be provided.'
        });
      }

      const updateData = {};

      if (name !== undefined) {
        if (typeof name !== 'string' || !name.trim()) {
          return sendJson(res, 400, {
            error: "Validation failed: 'name' must be a non-empty string."
          });
        }
        updateData.name = name.trim();
      }

      if (email !== undefined) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (typeof email !== 'string' || !email.trim() || !emailRegex.test(email.trim())) {
          return sendJson(res, 400, {
            error: 'Validation failed: Invalid email format.'
          });
        }

        const existingWithEmail = UserModel.getUserByEmail(email.trim());
        if (existingWithEmail && String(existingWithEmail.id) !== String(id)) {
          return sendJson(res, 409, {
            error: 'Conflict: Email is already used by another user.'
          });
        }
        updateData.email = email.trim();
      }

      if (password !== undefined) {
        if (typeof password !== 'string' || !password.trim()) {
          return sendJson(res, 400, {
            error: "Validation failed: 'password' must be a non-empty string."
          });
        }
        updateData.password = password.trim();
      }

      const updatedUser = UserModel.updateUser(id, updateData);

      return sendJson(res, 200, {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        createdAt: updatedUser.createdAt,
        updatedAt: updatedUser.updatedAt
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error.' });
    }
  },

  /**
   * DELETE /api/users/:id
   * Deletes a user by ID.
   */
  async deleteUser(req, res, id) {
    const targetUser = UserModel.getUserById(id);
    if (!targetUser) {
      return sendJson(res, 404, { error: 'User not found.' });
    }

    try {
      const deleted = UserModel.deleteUser(id);
      if (!deleted) {
        return sendJson(res, 404, { error: 'User not found.' });
      }
      res.writeHead(204);
      return res.end();
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error.' });
    }
  },

  /**
   * GET /api/users/:id/jobs
   * Retrieves all job postings created by a specific user.
   */
  async getUserJobs(req, res, id) {
    try {
      const user = UserModel.getUserById(id);
      if (!user) {
        return sendJson(res, 404, { error: 'User not found.' });
      }

      const jobPostingRepository = require('../repositories/jobPostingRepository');
      const jobs = await jobPostingRepository.findAll({ alumniId: id });
      return sendJson(res, 200, jobs);
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error.' });
    }
  },

  /**
   * POST /api/users/:id/jobs
   * Creates a new job posting associated with a specific user.
   */
  async createUserJob(req, res, id) {
    const user = UserModel.getUserById(id);
    if (!user) {
      return sendJson(res, 404, { error: 'User not found.' });
    }

    try {
      const rawBody = await getRequestBody(req);
      let parsed;
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch (jsonErr) {
        return sendJson(res, 400, { error: 'Invalid JSON format.' });
      }

      const { title, description, companyName, employmentType } = parsed;
      if (!title || !description || !companyName || !employmentType) {
        return sendJson(res, 400, {
          error: "Validation failed: 'title', 'description', 'companyName', and 'employmentType' are required."
        });
      }

      const jobPostingRepository = require('../repositories/jobPostingRepository');
      const postingData = {
        ...parsed,
        alumniId: Number(id)
      };

      const created = await jobPostingRepository.create(postingData);
      return sendJson(res, 201, created);
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error.' });
    }
  },

  /**
   * POST /api/register
   * Registers a new user adhering to DDD Identity context & Security Principles.
   */
  async register(req, res) {
    try {
      const rawBody = await getRequestBody(req);
      let parsed;
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch (jsonErr) {
        return sendJson(res, 400, { error: 'Invalid JSON format.' });
      }

      const {
        name,
        email,
        password,
        confirmPassword,
        role = 'student',
        studentId,
        department,
        yearOfStudy,
        graduationYear,
        company,
        jobTitle,
        location,
        mentorshipOptIn,
        invitationCode,
        adminBranch,
        masterKey,
        affiliation
      } = parsed;

      // 1. Basic validation
      if (!name || !name.trim() || !email || !email.trim() || !password || !password.trim()) {
        return sendJson(res, 400, { error: 'Name, email, and password are required fields.' });
      }

      if (confirmPassword && password !== confirmPassword) {
        return sendJson(res, 400, { error: 'Passwords do not match.' });
      }

      if (password.length < 6) {
        return sendJson(res, 400, { error: 'Password must be at least 6 characters long.' });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        return sendJson(res, 400, { error: 'Invalid email address format.' });
      }

      const targetRole = String(role).trim().toLowerCase();
      const validRoles = ['student', 'teacher', 'alumni', 'admin', 'guest'];
      if (!validRoles.includes(targetRole)) {
        return sendJson(res, 400, { error: `Invalid role selected. Permitted: ${validRoles.join(', ')}` });
      }

      // 2. Uniqueness Check (409 Conflict)
      const existingUser = userRepository.findByEmail(email.trim());
      if (existingUser) {
        return sendJson(res, 409, { error: 'An account with this email address already exists.' });
      }

      // 3. Guest Access Code Gate (403 Forbidden)
      if (targetRole === 'guest') {
        const validCodes = ['ALUMNI-GUEST-2026', 'DEAN-VIP-GUEST', 'INVITE-2026'];
        if (!invitationCode || !validCodes.includes(invitationCode.trim().toUpperCase())) {
          return sendJson(res, 403, {
            error: 'Guest access requires a valid Admin invitation code (e.g. ALUMNI-GUEST-2026).'
          });
        }
      }

      // 4. Admin Master Key Gate (403 Forbidden)
      if (targetRole === 'admin') {
        if (!masterKey || masterKey.trim() !== 'ADMIN-MASTER-2026') {
          return sendJson(res, 403, {
            error: 'Administrator registration requires a valid Institutional Master Key.'
          });
        }
      }

      // 5. Construct Profile Metadata by Role
      const profile = {};
      if (targetRole === 'student') {
        profile.studentId = studentId ? String(studentId).trim() : null;
        profile.department = department ? String(department).trim() : 'Management Information Systems';
        profile.yearOfStudy = yearOfStudy ? String(yearOfStudy).trim() : '3rd Year';
      } else if (targetRole === 'alumni') {
        profile.graduationYear = graduationYear ? Number(graduationYear) : new Date().getFullYear();
        profile.department = department ? String(department).trim() : 'Management Information Systems';
        profile.company = company ? String(company).trim() : null;
        profile.jobTitle = jobTitle ? String(jobTitle).trim() : null;
        profile.location = location ? String(location).trim() : 'Istanbul, TR';
        profile.mentorshipOptIn = Boolean(mentorshipOptIn);
      } else if (targetRole === 'teacher') {
        profile.department = department ? String(department).trim() : 'Management Information Systems';
        profile.title = jobTitle ? String(jobTitle).trim() : 'Faculty Instructor';
      } else if (targetRole === 'guest') {
        profile.affiliation = affiliation ? String(affiliation).trim() : 'External Guest';
        profile.invitationCode = invitationCode ? String(invitationCode).trim().toUpperCase() : null;
      } else if (targetRole === 'admin') {
        profile.adminBranch = adminBranch === 'academician' ? 'Academician (Faculty)' : 'Representer Student';
      }

      // 6. Verify Google reCAPTCHA (accepts both 'g-recaptcha-response' and 'captchaToken')
      const remoteIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || null;
      const incomingCaptchaToken = parsed['g-recaptcha-response'] || parsed.captchaToken || '';
      const captchaResult = await captchaService.verifyCaptcha(incomingCaptchaToken, remoteIp);
      if (!captchaResult.success) {
        return sendJson(res, 400, {
          error: captchaResult.message || 'reCAPTCHA verification failed.',
          captcha: captchaResult
        });
      }

      // 7. Persistence with Salt + Hash (Done in repository)
      const createdUser = userRepository.create({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password: password.trim(),
        role: targetRole,
        profile
      });

      // 8. Send Welcome Email via Mailtrap Service (non-fatal if provider is unreachable)
      let mailResult = null;
      try {
        mailResult = await mailService.sendWelcomeEmail(createdUser);
      } catch (mailErr) {
        console.warn('[MAIL SERVICE] Welcome email failed:', mailErr.message);
        mailResult = { success: false, error: mailErr.message };
      }

      // 9. Generate Signed Token & HttpOnly Session Cookie
      const token = generateAuthToken(createdUser);
      res.setHeader('Set-Cookie', buildAuthCookie(token));

      return sendJson(res, 201, {
        success: true,
        message: 'Account registered successfully.',
        token,
        user: createdUser,
        mail: mailResult
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error during registration.' });
    }
  },

  /**
   * POST /api/login
   * Authenticates a user and returns an Auth Token.
   * Adheres to Information Leakage Prevention (generic 401 on failure).
   */
  async login(req, res) {
    try {
      const rawBody = await getRequestBody(req);
      let parsed;
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch (jsonErr) {
        return sendJson(res, 400, { error: 'Invalid JSON format.' });
      }

      const { email, password } = parsed;
      if (!email || !password) {
        return sendJson(res, 400, { error: 'Email and password are required.' });
      }

      const user = userRepository.findByEmail(email.trim());
      // IF email not found OR password hash does not match -> Generic 401
      if (!user || !userRepository.verifyPassword(password, user.passwordHash)) {
        return sendJson(res, 401, { error: 'Invalid email or password.' });
      }

      const safeUser = userRepository.sanitizeUser(user);
      const token = generateAuthToken(safeUser);
      res.setHeader('Set-Cookie', buildAuthCookie(token));
      res.setHeader('Cache-Control', 'no-store');
      return sendJson(res, 200, {
        success: true,
        message: 'Login successful.',
        token,
        user: safeUser
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error during login.' });
    }
  },

  /**
   * POST /api/logout
   * Revokes the current session token server-side and clears the HttpOnly cookie.
   */
  async logout(req, res) {
    try {
      const token = extractTokenFromRequest(req);
      if (token) {
        revokeToken(token);
      }
      res.setHeader('Set-Cookie', buildClearAuthCookie());
      res.setHeader('Cache-Control', 'no-store');
      return sendJson(res, 200, {
        success: true,
        message: 'Logged out successfully.'
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error during logout.' });
    }
  },

  /**
   * GET /api/auth/me
   * Returns the authenticated user's sanitized profile (never exposes passwordHash).
   */
  async me(req, res) {
    if (!req.user) {
      return sendJson(res, 401, {
        authenticated: false,
        error: 'Unauthorized',
        message: 'Authentication required.'
      });
    }
    const dbUser = userRepository.findById(req.user.id);
    const safeUser = dbUser
      ? userRepository.sanitizeUser(dbUser)
      : {
          id: req.user.id,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role || 'student',
          isAdmin: Boolean(req.user.isAdmin),
          isAdminTeacher: Boolean(req.user.isAdminTeacher),
          adminTitle: req.user.adminTitle || null,
          profile: req.user.profile || {}
        };

    res.setHeader('Cache-Control', 'no-store');
    return sendJson(res, 200, {
      authenticated: true,
      user: safeUser
    });
  },

  /**
   * GET /api/admin/roles
   * Returns current Admin Teacher, up to 2 Student Admins, and lists of students/teachers.
   */
  async getAdminRoles(req, res) {
    try {
      const summary = userRepository.getAdminRolesSummary();
      return sendJson(res, 200, { success: true, data: summary });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: 'Failed to load admin roles.' });
    }
  },

  /**
   * POST /api/admin/student-admins
   * Only Admin Teacher can grant, revoke, or replace one of the 2 Student Admin seats.
   * Body: { userId, grant: true|false, replaceUserId?: number }
   */
  async updateStudentAdmin(req, res) {
    try {
      const rawBody = await getRequestBody(req);
      let parsed;
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON format.' });
      }

      const { userId, grant = true, replaceUserId = null } = parsed;
      if (!userId) {
        return sendJson(res, 400, { success: false, error: 'userId is required.' });
      }

      const result = userRepository.setStudentAdmin(userId, Boolean(grant), replaceUserId);
      if (result.error) {
        return sendJson(res, result.status || 400, { success: false, error: result.error });
      }

      return sendJson(res, 200, {
        success: true,
        message: Boolean(grant)
          ? `${result.user.name} artık Student Admin yetkisine sahip.`
          : `${result.user.name} kullanıcısının Student Admin yetkisi kaldırıldı.`,
        user: result.user,
        data: result.summary
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: 'Internal server error.' });
    }
  },

  /**
   * POST /api/auth/forgot-password
   * Generates a 15-minute reset token, stores its SHA-256 hash, and emails the reset link via Mailtrap.
   * Always returns generic 200 to prevent account enumeration.
   */
  async forgotPassword(req, res) {
    try {
      const rawBody = await getRequestBody(req);
      let parsed;
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON format.' });
      }

      const { email, captchaToken } = parsed;
      if (!email || typeof email !== 'string' || !email.trim()) {
        return sendJson(res, 400, { error: 'Email address is required.' });
      }

      const remoteIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || null;
      const captchaResult = await captchaService.verifyCaptcha(captchaToken, remoteIp);
      if (!captchaResult.success) {
        return sendJson(res, 400, { error: captchaResult.message || 'reCAPTCHA verification failed.' });
      }

      const user = userRepository.findByEmail(email.trim());
      if (user) {
        const rawResetToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawResetToken).digest('hex');
        const expiresAt = Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000;

        userRepository.setResetToken(user.id, tokenHash, expiresAt);

        try {
          await mailService.sendPasswordResetEmail(user, rawResetToken, RESET_TOKEN_TTL_MINUTES);
        } catch (mailErr) {
          console.warn('[MAIL SERVICE] Password reset email failed:', mailErr.message);
        }
      }

      return sendJson(res, 200, {
        success: true,
        message: 'If an account with that email exists, a password reset link (valid for 15 minutes) has been sent.'
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error during password reset request.' });
    }
  },

  /**
   * POST /api/auth/reset-password
   * Validates the 15-minute reset token & reCAPTCHA, then updates the user's PBKDF2 password hash.
   */
  async resetPassword(req, res) {
    try {
      const rawBody = await getRequestBody(req);
      let parsed;
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON format.' });
      }

      const { token, newPassword, captchaToken } = parsed;
      if (!token || typeof token !== 'string' || !token.trim()) {
        return sendJson(res, 400, { error: 'Reset token is required.' });
      }
      if (!newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 6) {
        return sendJson(res, 400, { error: 'New password must be at least 6 characters.' });
      }

      const remoteIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || null;
      const captchaResult = await captchaService.verifyCaptcha(captchaToken, remoteIp);
      if (!captchaResult.success) {
        return sendJson(res, 400, { error: captchaResult.message || 'reCAPTCHA verification failed.' });
      }

      const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
      const updatedUser = userRepository.resetPasswordWithToken(tokenHash, newPassword);
      if (!updatedUser) {
        return sendJson(res, 400, { error: 'Reset token is invalid or has expired (15-minute limit).' });
      }

      return sendJson(res, 200, {
        success: true,
        message: 'Password updated successfully. You can now log in with your new password.'
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error during password reset.' });
    }
  }
};

module.exports = ApiUserController;

