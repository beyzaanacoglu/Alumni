const feedRepository = require('../repositories/feedRepository');
const { isAdminUser, sendForbidden } = require('../middlewares/roleMiddleware');

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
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
  return String(name).trim().split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase() || 'US';
}

function formatUserMeta(user) {
  if (!user) {
    return {
      authorId: null,
      authorName: 'Guest Visitor',
      authorTitle: 'Visitor',
      authorAvatar: 'GV',
      authorBadge: '🎟️ Visitor'
    };
  }
  const role = user.role || 'student';
  let badge = '🎓 Student';
  let title = 'Student Member';
  if (user.isAdminTeacher) {
    badge = '⭐ Admin Teacher';
    title = 'Admin Teacher • Faculty Lead';
  } else if (role === 'teacher') {
    badge = '👩‍🏫 Teacher';
    title = (user.profile && user.profile.title) || 'Faculty Instructor';
  } else if (role === 'student' && user.isAdmin) {
    badge = '🛡️ Student Admin';
    title = (user.profile && user.profile.department) ? `Student Admin • ${user.profile.department}` : 'Student Admin';
  } else if (role === 'alumni') {
    badge = '🎓 Alum';
    title = (user.profile && user.profile.jobTitle)
      ? `${user.profile.jobTitle}${user.profile.company ? ' @ ' + user.profile.company : ''}`
      : 'Alumni Member';
  } else if (role === 'guest') {
    badge = '🎟️ Guest';
    title = (user.profile && user.profile.affiliation) || 'Community Visitor';
  } else if (user.profile && user.profile.department) {
    title = [user.profile.yearOfStudy, user.profile.department].filter(Boolean).join(' • ');
  }

  return {
    authorId: user.id,
    authorName: user.name,
    authorTitle: title,
    authorAvatar: getInitials(user.name),
    authorBadge: badge
  };
}

const apiFeedController = {
  async getFeed(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      const category = url.searchParams.get('category');
      const currentUserName = req.user ? req.user.name : null;
      const posts = feedRepository.getAll(category, currentUserName);
      return sendJson(res, 200, { success: true, count: posts.length, data: posts });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  },

  async createPost(req, res) {
    try {
      const body = await parseJsonBody(req);
      if (!body.content || !body.content.trim()) {
        return sendJson(res, 400, { success: false, error: 'Gönderi içeriği boş olamaz.' });
      }
      const userMeta = formatUserMeta(req.user);
      const newPost = feedRepository.create({
        ...body,
        authorId: userMeta.authorId,
        authorName: userMeta.authorName,
        authorTitle: body.authorTitle || userMeta.authorTitle,
        authorAvatar: userMeta.authorAvatar,
        authorBadge: body.authorBadge || userMeta.authorBadge
      });
      return sendJson(res, 201, { success: true, message: 'Gönderi başarıyla paylaşıldı.', data: newPost });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  },

  async deletePost(req, res, id) {
    const post = feedRepository.findById(id);
    if (!post) {
      return sendJson(res, 404, { success: false, error: 'Gönderi bulunamadı.' });
    }
    const isOwner = req.user && post.authorId && String(post.authorId) === String(req.user.id);
    if (!isAdminUser(req.user) && !isOwner) {
      return sendForbidden(res, 'Bu gönderiyi sadece sahibi veya adminler silebilir.');
    }
    feedRepository.deletePost(id);
    return sendJson(res, 200, { success: true, message: 'Gönderi silindi.' });
  },

  async toggleLike(req, res, id) {
    try {
      const body = await parseJsonBody(req).catch(() => ({}));
      const userName = (req.user && req.user.name) || body.userName || 'Guest Visitor';
      const updatedPost = feedRepository.toggleLike(id, userName);
      if (!updatedPost) {
        return sendJson(res, 404, { success: false, error: 'Gönderi bulunamadı.' });
      }
      return sendJson(res, 200, { success: true, data: updatedPost });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  },

  async addComment(req, res, id) {
    try {
      const body = await parseJsonBody(req);
      if (!body.text || !body.text.trim()) {
        return sendJson(res, 400, { success: false, error: 'Yorum metni boş olamaz.' });
      }
      const userMeta = formatUserMeta(req.user);
      const result = feedRepository.addComment(id, {
        text: body.text.trim(),
        authorId: userMeta.authorId,
        authorName: userMeta.authorName,
        authorTitle: `${userMeta.authorBadge} • ${userMeta.authorTitle}`,
        authorAvatar: userMeta.authorAvatar
      });
      if (!result) {
        return sendJson(res, 404, { success: false, error: 'Gönderi bulunamadı.' });
      }
      return sendJson(res, 201, { success: true, message: 'Yorum eklendi.', data: result.newComment, post: result.post });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message });
    }
  },

  async deleteComment(req, res, postId, commentId) {
    const post = feedRepository.findById(postId);
    if (!post) {
      return sendJson(res, 404, { success: false, error: 'Gönderi bulunamadı.' });
    }
    const comment = (post.comments || []).find(c => Number(c.id) === Number(commentId));
    if (!comment) {
      return sendJson(res, 404, { success: false, error: 'Yorum bulunamadı.' });
    }
    const isOwner = req.user && comment.authorId && String(comment.authorId) === String(req.user.id);
    if (!isAdminUser(req.user) && !isOwner) {
      return sendForbidden(res, 'Bu yorumu sadece sahibi veya adminler silebilir.');
    }
    const updated = feedRepository.deleteComment(postId, commentId);
    return sendJson(res, 200, { success: true, message: 'Yorum silindi.', post: updated });
  }
};

module.exports = apiFeedController;
