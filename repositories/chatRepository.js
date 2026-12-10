const fs = require('fs');
const path = require('path');

const MESSAGES_FILE = path.join(__dirname, '..', 'data', 'messages.json');

function ensureFile() {
  const dir = path.dirname(MESSAGES_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(MESSAGES_FILE)) {
    fs.writeFileSync(MESSAGES_FILE, JSON.stringify([], null, 2), 'utf8');
  }
}

function readAll() {
  ensureFile();
  try {
    const raw = fs.readFileSync(MESSAGES_FILE, 'utf8');
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(messages) {
  ensureFile();
  fs.writeFileSync(MESSAGES_FILE, JSON.stringify(messages, null, 2), 'utf8');
}

const chatRepository = {
  /**
   * Returns all messages exchanged between userA and userB sorted chronologically.
   */
  getThread(userA, userB) {
    const a = String(userA);
    const b = String(userB);
    return readAll()
      .filter(
        m =>
          (String(m.senderId) === a && String(m.receiverId) === b) ||
          (String(m.senderId) === b && String(m.receiverId) === a)
      )
      .sort((x, y) => new Date(x.createdAt) - new Date(y.createdAt));
  },

  /**
   * Marks all unread messages sent by peerId to currentUserId as read.
   */
  markThreadAsRead(currentUserId, peerId) {
    const me = String(currentUserId);
    const peer = String(peerId);
    const messages = readAll();
    let changed = false;
    const now = new Date().toISOString();

    for (const msg of messages) {
      if (String(msg.senderId) === peer && String(msg.receiverId) === me && !msg.readAt) {
        msg.readAt = now;
        changed = true;
      }
    }

    if (changed) {
      writeAll(messages);
    }
  },

  /**
   * Creates and persists a new direct message.
   */
  createMessage({ senderId, receiverId, content }) {
    const messages = readAll();
    const nextId = messages.length > 0 ? Math.max(...messages.map(m => Number(m.id) || 0)) + 1 : 1;

    const msg = {
      id: nextId,
      senderId: Number(senderId) || senderId,
      receiverId: Number(receiverId) || receiverId,
      content: String(content).trim(),
      createdAt: new Date().toISOString(),
      readAt: null
    };

    messages.push(msg);
    writeAll(messages);
    return msg;
  },

  /**
   * Returns conversation summaries for currentUserId:
   * Map<peerIdString, { peerId, lastMessage, unreadCount }>
   */
  getConversationSummaries(currentUserId) {
    const me = String(currentUserId);
    const messages = readAll();
    const byPeer = new Map();

    for (const msg of messages) {
      const s = String(msg.senderId);
      const r = String(msg.receiverId);
      if (s !== me && r !== me) continue;

      const peerId = s === me ? r : s;
      let entry = byPeer.get(peerId);
      if (!entry) {
        entry = { peerId, lastMessage: msg, unreadCount: 0 };
        byPeer.set(peerId, entry);
      } else if (new Date(msg.createdAt) >= new Date(entry.lastMessage.createdAt)) {
        entry.lastMessage = msg;
      }

      if (r === me && !msg.readAt) {
        entry.unreadCount += 1;
      }
    }

    return Array.from(byPeer.values()).sort(
      (a, b) => new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt)
    );
  }
};

module.exports = chatRepository;
