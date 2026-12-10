const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '..', 'data', 'classroom.json');

const INITIAL_DATA = {
  assignments: [
    {
      id: 1,
      type: 'assignment',
      courseName: 'MIS 304 • Web Programming',
      title: 'REST API & Community Portal Architecture',
      description: 'Design and build a layered REST API with authentication, role-based access control, and a responsive frontend. Submit your GitHub repository link, live demo URL, and a brief summary of your architecture.',
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      maxPoints: 100,
      tags: ['Node.js', 'REST API', 'Full-Stack'],
      createdById: 0,
      createdByName: 'Admin Teacher',
      createdByEmail: 'adminteacher@gmail.com',
      status: 'active',
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 2,
      type: 'task',
      courseName: 'Creative Studio Challenge',
      title: 'En Değişik Oyun Tasarımı (Most Unusual Game Design) 🎮',
      description: 'Alışılmışın dışında mekaniklere sahip bir oyun tasarımı veya oynanabilir prototip geliştirin! En yaratıcı tasarımlar hocalarınız tarafından öğrencinin credit\'i verilerek ana Live Feed\'de tüm mezunlar ve ziyaretçilerle paylaşılacak.',
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      maxPoints: 100,
      tags: ['Game Design', 'Creativity', 'Challenge', 'Spotlight'],
      createdById: 0,
      createdByName: 'Admin Teacher',
      createdByEmail: 'adminteacher@gmail.com',
      status: 'active',
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
    }
  ],
  submissions: [
    {
      id: 101,
      assignmentId: 2,
      studentId: 5,
      studentName: 'beyz a',
      studentEmail: 'bbeyza@gmail.com',
      studentTitle: '3rd Year • Management Information Systems',
      projectTitle: 'Reverse Gravity Sound Maze',
      description: 'Oyuncunun karakteri göremediği, sadece ses yankıları ve yerçekimini tersine çevirerek labirentten çıktığı deneysel bir tarayıcı oyunu tasarımı.',
      demoUrl: 'https://itch.io',
      repoUrl: 'https://github.com',
      imageUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80',
      techStack: ['HTML5 Canvas', 'Web Audio API', 'JavaScript'],
      status: 'submitted',
      grade: null,
      feedback: '',
      gradedBy: null,
      gradedAt: null,
      featuredPostId: null,
      featuredByName: null,
      createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString()
    }
  ],
  projects: [
    {
      id: 201,
      studentId: 5,
      studentName: 'beyz a',
      studentEmail: 'bbeyza@gmail.com',
      studentTitle: '3rd Year • Management Information Systems',
      title: 'Campus Buddy AI Schedule Planner',
      category: 'Web App',
      description: 'Öğrencilerin ders programlarını, kulüp etkinliklerini ve sınav haftalarını tek ekranda planlayıp arkadaşlarıyla paylaşabildiği hafif bir web uygulaması.',
      demoUrl: 'https://github.com',
      repoUrl: 'https://github.com',
      imageUrl: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=80',
      techStack: ['Node.js', 'Glassmorphism UI', 'Calendar API'],
      featuredPostId: null,
      featuredByName: null,
      createdAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString()
    }
  ]
};

function ensureFile() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(INITIAL_DATA, null, 2), 'utf8');
  }
}

function readDb() {
  ensureFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : []
    };
  } catch {
    return JSON.parse(JSON.stringify(INITIAL_DATA));
  }
}

function writeDb(db) {
  ensureFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function nextId(list, base = 1) {
  if (!list || list.length === 0) return base;
  return Math.max(...list.map(x => Number(x.id) || 0)) + 1;
}

function normalizeTags(input) {
  if (Array.isArray(input)) {
    return input.map(t => String(t).trim()).filter(Boolean).slice(0, 8);
  }
  if (typeof input === 'string') {
    return input.split(',').map(t => t.trim()).filter(Boolean).slice(0, 8);
  }
  return [];
}

const classroomRepository = {
  getOverview(currentUser) {
    const db = readDb();
    const isStaff = Boolean(
      currentUser &&
      (currentUser.role === 'teacher' || currentUser.isAdmin || currentUser.isAdminTeacher || currentUser.role === 'admin')
    );

    const taskIds = new Set(db.assignments.filter(a => a.type === 'task').map(a => a.id));

    const visibleSubmissions = db.submissions.filter(sub => {
      if (isStaff) return true;
      if (currentUser && String(sub.studentId) === String(currentUser.id)) return true;
      // Creative task submissions are visible for inspiration & community showcase
      if (taskIds.has(sub.assignmentId)) return true;
      return false;
    });

    const sortByNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

    return {
      assignments: db.assignments.filter(a => a.type === 'assignment').sort(sortByNewest),
      tasks: db.assignments.filter(a => a.type === 'task').sort(sortByNewest),
      submissions: visibleSubmissions.sort(sortByNewest),
      projects: db.projects.sort(sortByNewest)
    };
  },

  findItemById(id) {
    const db = readDb();
    return db.assignments.find(a => Number(a.id) === Number(id)) || null;
  },

  createItem(data, author) {
    const db = readDb();
    const item = {
      id: nextId(db.assignments, 1),
      type: data.type === 'task' ? 'task' : 'assignment',
      courseName: (data.courseName || (data.type === 'task' ? 'Open Challenge' : 'General Course')).trim(),
      title: String(data.title || '').trim(),
      description: String(data.description || '').trim(),
      dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
      maxPoints: data.maxPoints !== undefined && data.maxPoints !== '' ? Number(data.maxPoints) : 100,
      tags: normalizeTags(data.tags),
      createdById: author.id,
      createdByName: author.name,
      createdByEmail: author.email,
      status: 'active',
      createdAt: new Date().toISOString()
    };
    db.assignments.unshift(item);
    writeDb(db);
    return item;
  },

  updateItem(id, data) {
    const db = readDb();
    const idx = db.assignments.findIndex(a => Number(a.id) === Number(id));
    if (idx === -1) return null;

    const item = db.assignments[idx];
    if (data.title !== undefined) item.title = String(data.title).trim();
    if (data.courseName !== undefined) item.courseName = String(data.courseName).trim();
    if (data.description !== undefined) item.description = String(data.description).trim();
    if (data.dueDate !== undefined) item.dueDate = data.dueDate ? new Date(data.dueDate).toISOString() : null;
    if (data.maxPoints !== undefined && data.maxPoints !== '') item.maxPoints = Number(data.maxPoints);
    if (data.tags !== undefined) item.tags = normalizeTags(data.tags);
    if (data.status !== undefined && ['active', 'closed'].includes(data.status)) item.status = data.status;
    item.updatedAt = new Date().toISOString();

    db.assignments[idx] = item;
    writeDb(db);
    return item;
  },

  deleteItem(id) {
    const db = readDb();
    const idx = db.assignments.findIndex(a => Number(a.id) === Number(id));
    if (idx === -1) return false;
    db.assignments.splice(idx, 1);
    db.submissions = db.submissions.filter(s => Number(s.assignmentId) !== Number(id));
    writeDb(db);
    return true;
  },

  findSubmissionById(id) {
    const db = readDb();
    return db.submissions.find(s => Number(s.id) === Number(id)) || null;
  },

  submitWork(assignmentId, data, student) {
    const db = readDb();
    const item = db.assignments.find(a => Number(a.id) === Number(assignmentId));
    if (!item) return { error: 'Ödev veya task bulunamadı.', status: 404 };

    const now = new Date();
    const isLate = item.dueDate ? now > new Date(item.dueDate) : false;
    const studentTitle =
      (student.profile && (student.profile.yearOfStudy || student.profile.department))
        ? [student.profile.yearOfStudy, student.profile.department].filter(Boolean).join(' • ')
        : 'Student Member';

    const existingIdx = db.submissions.findIndex(
      s => Number(s.assignmentId) === Number(assignmentId) && String(s.studentId) === String(student.id)
    );

    if (existingIdx !== -1) {
      const existing = db.submissions[existingIdx];
      existing.projectTitle = String(data.projectTitle || existing.projectTitle || item.title).trim();
      existing.description = String(data.description || '').trim();
      existing.demoUrl = String(data.demoUrl || '').trim();
      existing.repoUrl = String(data.repoUrl || '').trim();
      existing.imageUrl = String(data.imageUrl || '').trim();
      existing.techStack = normalizeTags(data.techStack);
      existing.status = existing.grade !== null ? 'graded' : (isLate ? 'late' : 'submitted');
      existing.updatedAt = now.toISOString();
      db.submissions[existingIdx] = existing;
      writeDb(db);
      return { submission: existing, updated: true };
    }

    const newSub = {
      id: nextId(db.submissions, 100),
      assignmentId: Number(assignmentId),
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      studentTitle,
      projectTitle: String(data.projectTitle || item.title).trim(),
      description: String(data.description || '').trim(),
      demoUrl: String(data.demoUrl || '').trim(),
      repoUrl: String(data.repoUrl || '').trim(),
      imageUrl: String(data.imageUrl || '').trim(),
      techStack: normalizeTags(data.techStack),
      status: isLate ? 'late' : 'submitted',
      grade: null,
      feedback: '',
      gradedBy: null,
      gradedAt: null,
      featuredPostId: null,
      featuredByName: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    };

    db.submissions.unshift(newSub);
    writeDb(db);
    return { submission: newSub, updated: false };
  },

  gradeSubmission(id, grade, feedback, grader) {
    const db = readDb();
    const idx = db.submissions.findIndex(s => Number(s.id) === Number(id));
    if (idx === -1) return null;

    const sub = db.submissions[idx];
    sub.grade = grade !== undefined && grade !== null && grade !== '' ? Number(grade) : sub.grade;
    sub.feedback = feedback !== undefined ? String(feedback).trim() : sub.feedback;
    sub.status = 'graded';
    sub.gradedBy = grader.name;
    sub.gradedAt = new Date().toISOString();
    sub.updatedAt = new Date().toISOString();

    db.submissions[idx] = sub;
    writeDb(db);
    return sub;
  },

  deleteSubmission(id) {
    const db = readDb();
    const idx = db.submissions.findIndex(s => Number(s.id) === Number(id));
    if (idx === -1) return false;
    db.submissions.splice(idx, 1);
    writeDb(db);
    return true;
  },

  markSubmissionFeatured(id, postId, featuredByName) {
    const db = readDb();
    const idx = db.submissions.findIndex(s => Number(s.id) === Number(id));
    if (idx === -1) return null;
    db.submissions[idx].featuredPostId = postId;
    db.submissions[idx].featuredByName = featuredByName;
    db.submissions[idx].updatedAt = new Date().toISOString();
    writeDb(db);
    return db.submissions[idx];
  },

  findProjectById(id) {
    const db = readDb();
    return db.projects.find(p => Number(p.id) === Number(id)) || null;
  },

  createProject(data, student) {
    const db = readDb();
    const studentTitle =
      (student.profile && (student.profile.yearOfStudy || student.profile.department))
        ? [student.profile.yearOfStudy, student.profile.department].filter(Boolean).join(' • ')
        : (student.role === 'student' ? 'Student Member' : `${student.role} Member`);

    const project = {
      id: nextId(db.projects, 200),
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      studentTitle,
      title: String(data.title || '').trim(),
      category: String(data.category || 'Software Project').trim(),
      description: String(data.description || '').trim(),
      demoUrl: String(data.demoUrl || '').trim(),
      repoUrl: String(data.repoUrl || '').trim(),
      imageUrl: String(data.imageUrl || '').trim(),
      techStack: normalizeTags(data.techStack),
      featuredPostId: null,
      featuredByName: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    db.projects.unshift(project);
    writeDb(db);
    return project;
  },

  deleteProject(id) {
    const db = readDb();
    const idx = db.projects.findIndex(p => Number(p.id) === Number(id));
    if (idx === -1) return false;
    db.projects.splice(idx, 1);
    writeDb(db);
    return true;
  },

  markProjectFeatured(id, postId, featuredByName) {
    const db = readDb();
    const idx = db.projects.findIndex(p => Number(p.id) === Number(id));
    if (idx === -1) return null;
    db.projects[idx].featuredPostId = postId;
    db.projects[idx].featuredByName = featuredByName;
    db.projects[idx].updatedAt = new Date().toISOString();
    writeDb(db);
    return db.projects[idx];
  }
};

module.exports = classroomRepository;
