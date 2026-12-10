const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_FILE = path.join(__dirname, '..', 'data', 'users.json');
const ADMIN_TEACHER_EMAIL = 'adminteacher@gmail.com';
const ADMIN_TEACHER_DEFAULT_PASS = 'admint123456';
const MAX_STUDENT_ADMINS = 2;

function sanitizeUser(u) {
  if (!u) return null;
  const role = u.role || 'student';
  const isAdminTeacher = Boolean(u.isAdminTeacher || (u.email && u.email.toLowerCase() === ADMIN_TEACHER_EMAIL));
  const isAdmin = Boolean(u.isAdmin || isAdminTeacher || role === 'admin');
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: role === 'admin' ? 'teacher' : role,
    isAdmin,
    isAdminTeacher,
    adminTitle: isAdminTeacher ? 'Admin Teacher' : (isAdmin && role === 'student' ? 'Student Admin' : (isAdmin ? 'Admin' : null)),
    profile: u.profile || {},
    createdAt: u.createdAt,
    ...(u.updatedAt ? { updatedAt: u.updatedAt } : {})
  };
}

function ensureDataFile() {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2), 'utf8');
  }
}

let adminTeacherSeeded = false;

function getAll() {
  ensureDataFile();
  let users = [];
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    users = JSON.parse(raw || '[]');
    if (!Array.isArray(users)) users = [];
  } catch (err) {
    users = [];
  }

  if (!adminTeacherSeeded) {
    adminTeacherSeeded = true;
    const existing = users.find(u => u.email && u.email.toLowerCase() === ADMIN_TEACHER_EMAIL);
    let dirty = false;
    if (!existing) {
      const nextId = users.length > 0 ? Math.max(...users.map(u => Number(u.id) || 0)) + 1 : 1;
      users.push({
        id: nextId,
        name: 'Admin Teacher',
        email: ADMIN_TEACHER_EMAIL,
        role: 'teacher',
        isAdmin: true,
        isAdminTeacher: true,
        passwordHash: hashPassword(ADMIN_TEACHER_DEFAULT_PASS),
        profile: {
          department: 'Management Information Systems',
          title: 'Head Faculty & Platform Admin'
        },
        createdAt: new Date().toISOString()
      });
      dirty = true;
    } else if (!existing.isAdminTeacher || !existing.isAdmin || existing.role !== 'teacher') {
      existing.role = 'teacher';
      existing.isAdmin = true;
      existing.isAdminTeacher = true;
      dirty = true;
    }
    if (dirty) {
      saveAll(users);
    }
  }

  return users;
}

function saveAll(users) {
  ensureDataFile();
  fs.writeFileSync(DB_FILE, JSON.stringify(users, null, 2), 'utf8');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPasswordHash(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.includes(':')) return false;
  try {
    const [salt, originalHash] = storedHash.split(':');
    const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
  } catch (err) {
    return false;
  }
}

function verifyPassword(password, storedHash) {
  return verifyPasswordHash(password, storedHash);
}

const userRepository = {
  findByEmail(email) {
    if (!email) return null;
    const users = getAll();
    const normalized = email.trim().toLowerCase();
    return users.find(u => u.email.toLowerCase() === normalized) || null;
  },

  sanitizeUser,

  findAll() {
    const users = getAll();
    return users.map(u => sanitizeUser(u));
  },

  findById(id) {
    const users = getAll();
    return users.find(u => String(u.id) === String(id)) || null;
  },

  create({ name, email, password, role = 'student', profile = {}, isAdmin = false, isAdminTeacher = false }) {
    const users = getAll();
    const nextId = users.length > 0 ? Math.max(...users.map(u => Number(u.id) || 0)) + 1 : 1;

    const normalizedRole = role.trim().toLowerCase();
    const newUser = {
      id: nextId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: normalizedRole,
      isAdmin: Boolean(isAdmin || isAdminTeacher || normalizedRole === 'admin'),
      isAdminTeacher: Boolean(isAdminTeacher),
      passwordHash: hashPassword(password),
      profile: profile || {},
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    saveAll(users);

    return sanitizeUser(newUser);
  },

  getAdminRolesSummary() {
    const users = getAll().map(sanitizeUser);
    const adminTeacher = users.find(u => u.isAdminTeacher) || null;
    const studentAdmins = users.filter(u => u.role === 'student' && u.isAdmin);
    const students = users.filter(u => u.role === 'student');
    const teachers = users.filter(u => u.role === 'teacher');
    return {
      maxStudentAdmins: MAX_STUDENT_ADMINS,
      adminTeacher,
      studentAdmins,
      students,
      teachers
    };
  },

  setStudentAdmin(studentId, grant = true, replaceStudentId = null) {
    const users = getAll();
    const targetIdx = users.findIndex(u => String(u.id) === String(studentId));
    if (targetIdx === -1) {
      return { error: 'Öğrenci bulunamadı.', status: 404 };
    }
    const target = users[targetIdx];
    const targetRole = target.role || 'student';
    if (targetRole !== 'student') {
      return { error: 'Öğrenci adminliği sadece "student" rolündeki kullanıcılara verilebilir.', status: 400 };
    }

    if (grant) {
      if (target.isAdmin) {
        return { user: sanitizeUser(target), summary: this.getAdminRolesSummary() };
      }

      if (replaceStudentId) {
        const repIdx = users.findIndex(u => String(u.id) === String(replaceStudentId));
        if (repIdx !== -1 && (users[repIdx].role || 'student') === 'student') {
          users[repIdx].isAdmin = false;
          users[repIdx].updatedAt = new Date().toISOString();
        }
      }

      const currentStudentAdmins = users.filter(
        u => (u.role || 'student') === 'student' && Boolean(u.isAdmin)
      );
      if (currentStudentAdmins.length >= MAX_STUDENT_ADMINS) {
        return {
          error: `En fazla ${MAX_STUDENT_ADMINS} öğrenci admin atanabilir. Önce mevcut bir öğrenci adminin yetkisini kaldırın veya değiştirin.`,
          status: 409
        };
      }

      target.isAdmin = true;
      target.updatedAt = new Date().toISOString();
      users[targetIdx] = target;
      saveAll(users);
      return { user: sanitizeUser(target), summary: this.getAdminRolesSummary() };
    } else {
      target.isAdmin = false;
      target.updatedAt = new Date().toISOString();
      users[targetIdx] = target;
      saveAll(users);
      return { user: sanitizeUser(target), summary: this.getAdminRolesSummary() };
    }
  },

  verifyPassword(password, storedHash) {
    return verifyPassword(password, storedHash);
  },

  update(id, fields) {
    const users = getAll();
    const index = users.findIndex(u => String(u.id) === String(id));
    if (index === -1) return null;

    const user = users[index];

    if (fields.name !== undefined) {
      user.name = fields.name.trim();
    }
    if (fields.email !== undefined) {
      user.email = fields.email.trim().toLowerCase();
    }
    if (fields.password !== undefined && fields.password.trim()) {
      user.passwordHash = hashPassword(fields.password.trim());
    }

    user.updatedAt = new Date().toISOString();

    users[index] = user;
    saveAll(users);

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    };
  },

  delete(id) {
    const users = getAll();
    const index = users.findIndex(u => String(u.id) === String(id));
    if (index === -1) return false;

    users.splice(index, 1);
    saveAll(users);
    return true;
  },

  setResetToken(userId, tokenHash, expiresAt) {
    const users = getAll();
    const index = users.findIndex(u => String(u.id) === String(userId));
    if (index === -1) return false;

    users[index].resetTokenHash = tokenHash;
    users[index].resetTokenExpiresAt = expiresAt;
    users[index].updatedAt = new Date().toISOString();
    saveAll(users);
    return true;
  },

  findByResetToken(tokenHash) {
    if (!tokenHash) return null;
    const users = getAll();
    const now = Date.now();
    return users.find(
      u => u.resetTokenHash && u.resetTokenHash === tokenHash && u.resetTokenExpiresAt && now <= u.resetTokenExpiresAt
    ) || null;
  },

  resetPasswordWithToken(tokenHash, newPassword) {
    const users = getAll();
    const now = Date.now();
    const index = users.findIndex(
      u => u.resetTokenHash && u.resetTokenHash === tokenHash && u.resetTokenExpiresAt && now <= u.resetTokenExpiresAt
    );
    if (index === -1) return null;

    users[index].passwordHash = hashPassword(newPassword.trim());
    delete users[index].resetTokenHash;
    delete users[index].resetTokenExpiresAt;
    users[index].updatedAt = new Date().toISOString();
    saveAll(users);

    return {
      id: users[index].id,
      name: users[index].name,
      email: users[index].email,
      role: users[index].role || 'student'
    };
  }
};

module.exports = userRepository;
