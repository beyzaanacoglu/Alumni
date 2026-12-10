const fs = require('fs');
const path = require('path');
const chatRepository = require('../repositories/chatRepository');
const userRepository = require('../repositories/userRepository');

const USERS_FILE = path.join(__dirname, '..', 'data', 'users.json');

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

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

function getAllSanitizedUsers() {
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const arr = JSON.parse(raw || '[]');
    return arr.map(u => ({
      id: u.id,
      name: u.name || 'Unnamed User',
      email: u.email || '',
      role: u.role || 'student',
      profile: u.profile || {}
    }));
  } catch {
    return [];
  }
}

const ApiChatController = {
  /**
   * GET /api/chat/users?q=...
   * Lists/searches all registered users (excluding current user) so anyone can start a 1-on-1 chat.
   */
  async searchUsers(req, res, query = '') {
    const me = String(req.user.id);
    const q = String(query || '').trim().toLowerCase();

    const allUsers = getAllSanitizedUsers().filter(u => String(u.id) !== me);
    const filtered = q
      ? allUsers.filter(u => {
          const hay = [
            u.name,
            u.email,
            u.role,
            u.profile?.department,
            u.profile?.company,
            u.profile?.jobTitle,
            u.profile?.location
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        })
      : allUsers;

    return sendJson(res, 200, {
      users: filtered,
      total: filtered.length
    });
  },

  /**
   * GET /api/chat/conversations
   * Returns all active 1-on-1 conversations for the authenticated user.
   */
  async getConversations(req, res) {
    const me = req.user.id;
    const summaries = chatRepository.getConversationSummaries(me);
    const usersById = new Map(getAllSanitizedUsers().map(u => [String(u.id), u]));

    const conversations = summaries
      .map(s => {
        const peer = usersById.get(String(s.peerId));
        if (!peer) return null;
        return {
          peer,
          lastMessage: s.lastMessage,
          unreadCount: s.unreadCount
        };
      })
      .filter(Boolean);

    return sendJson(res, 200, {
      currentUserId: me,
      conversations
    });
  },

  /**
   * GET /api/chat/messages/:peerId
   * Returns full message history with peerId and marks incoming messages as read.
   */
  async getMessages(req, res, peerId) {
    const me = req.user.id;
    const peerRaw = userRepository.findById(peerId);
    if (!peerRaw) {
      return sendJson(res, 404, { error: 'User not found.' });
    }

    chatRepository.markThreadAsRead(me, peerRaw.id);
    const messages = chatRepository.getThread(me, peerRaw.id);

    return sendJson(res, 200, {
      currentUserId: me,
      peer: {
        id: peerRaw.id,
        name: peerRaw.name,
        email: peerRaw.email,
        role: peerRaw.role || 'student',
        profile: peerRaw.profile || {}
      },
      messages
    });
  },

  /**
   * POST /api/chat/messages
   * Sends a direct message from req.user.id to receiverId.
   */
  async sendMessage(req, res) {
    try {
      const rawBody = await getRequestBody(req);
      let parsed;
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON format.' });
      }

      const { receiverId, content } = parsed;
      if (receiverId === undefined || receiverId === null || String(receiverId).trim() === '') {
        return sendJson(res, 400, { error: 'receiverId is required.' });
      }
      if (!content || typeof content !== 'string' || !content.trim()) {
        return sendJson(res, 400, { error: 'Message content cannot be empty.' });
      }
      if (content.trim().length > 2000) {
        return sendJson(res, 400, { error: 'Message content cannot exceed 2000 characters.' });
      }

      const me = req.user.id;
      if (String(me) === String(receiverId)) {
        return sendJson(res, 400, { error: 'You cannot send a message to yourself.' });
      }

      const receiver = userRepository.findById(receiverId);
      if (!receiver) {
        return sendJson(res, 404, { error: 'Recipient user not found.' });
      }

      const message = chatRepository.createMessage({
        senderId: me,
        receiverId: receiver.id,
        content: content.trim()
      });

      return sendJson(res, 201, {
        success: true,
        message
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'Internal server error while sending message.' });
    }
  }
};

module.exports = ApiChatController;
