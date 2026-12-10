const ApiChatController = require('../controllers/apiChatController');

/**
 * Dispatches 1-on-1 Direct Messaging API routes:
 * - GET  /api/chat/users?q=...
 * - GET  /api/chat/conversations
 * - GET  /api/chat/messages/:peerId
 * - POST /api/chat/messages
 */
async function handleApiChatRoutes(req, res, pathWithoutPrefix) {
  const method = req.method;
  const path = pathWithoutPrefix.toLowerCase();

  if (method === 'GET' && path === '/api/chat/users') {
    const url = new URL(req.url, 'http://localhost');
    const q = url.searchParams.get('q') || '';
    await ApiChatController.searchUsers(req, res, q);
    return true;
  }

  if (method === 'GET' && path === '/api/chat/conversations') {
    await ApiChatController.getConversations(req, res);
    return true;
  }

  if (method === 'POST' && path === '/api/chat/messages') {
    await ApiChatController.sendMessage(req, res);
    return true;
  }

  const threadMatch = pathWithoutPrefix.match(/^\/api\/chat\/messages\/([^\/]+)$/i);
  if (method === 'GET' && threadMatch) {
    await ApiChatController.getMessages(req, res, threadMatch[1]);
    return true;
  }

  return false;
}

module.exports = {
  handleApiChatRoutes
};
