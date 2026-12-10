const classroomRepository = require('../repositories/classroomRepository');
const feedRepository = require('../repositories/feedRepository');
const { isAdminUser, isTeacherOrAdmin, sendForbidden } = require('../middlewares/roleMiddleware');

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 5 * 1024 * 1024) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function getInitials(name) {
  if (!name) return 'US';
  const parts = String(name).trim().split(/\s+/);
  return parts.map(p => p[0]).join('').slice(0, 2).toUpperCase() || 'US';
}

const apiClassroomController = {
  async getOverview(req, res) {
    try {
      const overview = classroomRepository.getOverview(req.user);
      return sendJson(res, 200, { success: true, data: overview });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  },

  async createItem(req, res) {
    if (!isTeacherOrAdmin(req.user)) {
      return sendForbidden(res, 'Sadece öğretmenler veya adminler ödev ve task oluşturabilir.');
    }
    try {
      const body = await parseJsonBody(req);
      if (!body.title || !String(body.title).trim()) {
        return sendJson(res, 400, { success: false, error: 'Başlık zorunludur.' });
      }
      if (!body.description || !String(body.description).trim()) {
        return sendJson(res, 400, { success: false, error: 'Açıklama zorunludur.' });
      }
      const item = classroomRepository.createItem(body, req.user);
      return sendJson(res, 201, {
        success: true,
        message: item.type === 'task' ? 'Task başarıyla oluşturuldu.' : 'Ödev başarıyla atandı.',
        data: item
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  },

  async updateItem(req, res, id) {
    const existing = classroomRepository.findItemById(id);
    if (!existing) {
      return sendJson(res, 404, { success: false, error: 'Ödev veya task bulunamadı.' });
    }
    if (!isAdminUser(req.user) && String(existing.createdById) !== String(req.user.id)) {
      return sendForbidden(res, 'Bu ödevi/taskı düzenleme yetkiniz yok.');
    }
    try {
      const body = await parseJsonBody(req);
      const updated = classroomRepository.updateItem(id, body);
      return sendJson(res, 200, { success: true, message: 'Güncellendi.', data: updated });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  },

  async deleteItem(req, res, id) {
    const existing = classroomRepository.findItemById(id);
    if (!existing) {
      return sendJson(res, 404, { success: false, error: 'Ödev veya task bulunamadı.' });
    }
    if (!isAdminUser(req.user) && String(existing.createdById) !== String(req.user.id)) {
      return sendForbidden(res, 'Bu ödevi/taskı silme yetkiniz yok.');
    }
    classroomRepository.deleteItem(id);
    return sendJson(res, 200, { success: true, message: 'Silindi.' });
  },

  async submitWork(req, res, assignmentId) {
    if (req.user.role !== 'student' && !isAdminUser(req.user)) {
      return sendForbidden(res, 'Sadece öğrenciler (veya adminler) ödev/task teslimi gönderebilir.');
    }
    try {
      const body = await parseJsonBody(req);
      if (!body.description || !String(body.description).trim()) {
        return sendJson(res, 400, { success: false, error: 'Teslim açıklaması zorunludur.' });
      }
      const result = classroomRepository.submitWork(assignmentId, body, req.user);
      if (result.error) {
        return sendJson(res, result.status || 400, { success: false, error: result.error });
      }
      return sendJson(res, result.updated ? 200 : 201, {
        success: true,
        message: result.updated ? 'Tesliminiz güncellendi.' : 'Tesliminiz başarıyla gönderildi!',
        data: result.submission
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  },

  async gradeSubmission(req, res, submissionId) {
    if (!isTeacherOrAdmin(req.user)) {
      return sendForbidden(res, 'Sadece öğretmenler veya adminler not verebilir.');
    }
    try {
      const body = await parseJsonBody(req);
      const updated = classroomRepository.gradeSubmission(submissionId, body.grade, body.feedback, req.user);
      if (!updated) {
        return sendJson(res, 404, { success: false, error: 'Teslim bulunamadı.' });
      }
      return sendJson(res, 200, {
        success: true,
        message: 'Not ve geri bildirim kaydedildi.',
        data: updated
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  },

  async deleteSubmission(req, res, submissionId) {
    const existing = classroomRepository.findSubmissionById(submissionId);
    if (!existing) {
      return sendJson(res, 404, { success: false, error: 'Teslim bulunamadı.' });
    }
    if (!isAdminUser(req.user) && String(existing.studentId) !== String(req.user.id)) {
      return sendForbidden(res, 'Bu teslimi silme yetkiniz yok.');
    }
    classroomRepository.deleteSubmission(submissionId);
    return sendJson(res, 200, { success: true, message: 'Teslim silindi.' });
  },

  async createProject(req, res) {
    if (req.user.role !== 'student' && !isAdminUser(req.user)) {
      return sendForbidden(res, 'Sadece öğrenciler (veya adminler) proje vitrininde proje yayınlayabilir.');
    }
    try {
      const body = await parseJsonBody(req);
      if (!body.title || !String(body.title).trim() || !body.description || !String(body.description).trim()) {
        return sendJson(res, 400, { success: false, error: 'Proje başlığı ve açıklaması zorunludur.' });
      }

      const project = classroomRepository.createProject(body, req.user);

      let feedPost = null;
      if (body.shareToFeed) {
        const badge = req.user.isAdmin ? '🛡️ Student Admin' : '🎓 Student Project';
        const techLine = project.techStack.length ? `\n\nTech Stack: ${project.techStack.map(t => '#' + t.replace(/\s+/g, '')).join(' ')}` : '';
        feedPost = feedRepository.create({
          authorId: req.user.id,
          authorName: req.user.name,
          authorTitle: project.studentTitle,
          authorAvatar: getInitials(req.user.name),
          authorBadge: badge,
          category: 'project',
          projectTitle: project.title,
          projectCategory: project.category,
          techStack: project.techStack,
          demoUrl: project.demoUrl,
          repoUrl: project.repoUrl,
          content: `🚀 Yeni Öğrenci Projesi: ${project.title}\n\n${project.description}${techLine}`,
          imageUrl: project.imageUrl,
          linkUrl: project.demoUrl || project.repoUrl || '/Alumni/classroom',
          linkTitle: project.demoUrl ? `View Live Demo • ${project.title}` : `Explore Project • ${project.title}`
        });
      }

      return sendJson(res, 201, {
        success: true,
        message: body.shareToFeed
          ? 'Projeniz hem Proje Vitrini\'nde hem de Ana Feed\'de yayınlandı!'
          : 'Projeniz Proje Vitrini\'nde yayınlandı!',
        data: project,
        feedPost
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  },

  async deleteProject(req, res, projectId) {
    const existing = classroomRepository.findProjectById(projectId);
    if (!existing) {
      return sendJson(res, 404, { success: false, error: 'Proje bulunamadı.' });
    }
    if (!isAdminUser(req.user) && String(existing.studentId) !== String(req.user.id)) {
      return sendForbidden(res, 'Bu projeyi silme yetkiniz yok.');
    }
    classroomRepository.deleteProject(projectId);
    return sendJson(res, 200, { success: true, message: 'Proje silindi.' });
  },

  /**
   * POST /api/classroom/feature
   * Teacher or Admin spotlights a Student's submission or project on the Main Live Feed WITH full student credit!
   * Body: { sourceType: 'submission' | 'project', sourceId: number, teacherNote?: string }
   */
  async featureToFeed(req, res) {
    if (!isTeacherOrAdmin(req.user)) {
      return sendForbidden(res, 'Sadece öğretmenler veya adminler öğrenci projelerini ana feed\'de öne çıkarabilir.');
    }
    try {
      const body = await parseJsonBody(req);
      const { sourceType, sourceId, teacherNote = '' } = body;

      let creditStudentName = '';
      let creditStudentId = null;
      let creditStudentTitle = '';
      let projectTitle = '';
      let taskTitle = '';
      let description = '';
      let demoUrl = '';
      let repoUrl = '';
      let imageUrl = '';
      let techStack = [];

      if (sourceType === 'submission') {
        const sub = classroomRepository.findSubmissionById(sourceId);
        if (!sub) return sendJson(res, 404, { success: false, error: 'Teslim bulunamadı.' });
        const item = classroomRepository.findItemById(sub.assignmentId);
        creditStudentId = sub.studentId;
        creditStudentName = sub.studentName;
        creditStudentTitle = sub.studentTitle || 'Student';
        projectTitle = sub.projectTitle;
        taskTitle = item ? item.title : 'Classroom Task';
        description = sub.description;
        demoUrl = sub.demoUrl;
        repoUrl = sub.repoUrl;
        imageUrl = sub.imageUrl;
        techStack = sub.techStack || [];
      } else if (sourceType === 'project') {
        const proj = classroomRepository.findProjectById(sourceId);
        if (!proj) return sendJson(res, 404, { success: false, error: 'Proje bulunamadı.' });
        creditStudentId = proj.studentId;
        creditStudentName = proj.studentName;
        creditStudentTitle = proj.studentTitle || 'Student';
        projectTitle = proj.title;
        taskTitle = proj.category || 'Student Project Showcase';
        description = proj.description;
        demoUrl = proj.demoUrl;
        repoUrl = proj.repoUrl;
        imageUrl = proj.imageUrl;
        techStack = proj.techStack || [];
      } else {
        return sendJson(res, 400, { success: false, error: "sourceType 'submission' veya 'project' olmalıdır." });
      }

      const teacherTitle = req.user.isAdminTeacher
        ? 'Admin Teacher • Faculty Lead'
        : (req.user.role === 'teacher' ? 'Faculty Instructor' : 'Platform Admin');
      const teacherBadge = req.user.isAdminTeacher
        ? '⭐ Admin Teacher'
        : (req.user.role === 'teacher' ? '👩‍🏫 Teacher Spotlight' : '🛡️ Admin Spotlight');

      const notePart = teacherNote && teacherNote.trim()
        ? `${teacherNote.trim()}\n\n`
        : `Öğrencimiz ${creditStudentName} tarafından geliştirilen "${projectTitle}" projesini tüm topluluğumuzla gururla paylaşıyoruz! 👏✨\n\n`;

      const postContent = `${notePart}📌 ${projectTitle}\n${description}`;

      const newPost = feedRepository.create({
        authorId: req.user.id,
        authorName: req.user.name,
        authorTitle: teacherTitle,
        authorAvatar: getInitials(req.user.name),
        authorBadge: teacherBadge,
        category: 'spotlight',
        projectTitle,
        taskTitle,
        creditStudentId,
        creditStudentName,
        creditStudentTitle,
        featuredByName: req.user.name,
        techStack,
        demoUrl,
        repoUrl,
        content: postContent,
        imageUrl,
        linkUrl: demoUrl || repoUrl || '/Alumni/classroom',
        linkTitle: demoUrl ? `Open Student Project • ${projectTitle}` : `View in Classroom & Showcase`
      });

      if (sourceType === 'submission') {
        classroomRepository.markSubmissionFeatured(sourceId, newPost.id, req.user.name);
      } else {
        classroomRepository.markProjectFeatured(sourceId, newPost.id, req.user.name);
      }

      return sendJson(res, 201, {
        success: true,
        message: `"${projectTitle}" öğrencinin credit'i ile Ana Feed'de öne çıkarıldı!`,
        data: newPost
      });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  }
};

module.exports = apiClassroomController;
