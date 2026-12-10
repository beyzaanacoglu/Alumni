const ApiUserController = require('../controllers/apiUserController');
const { checkRole, requireOwnerOrAdmin, requireAdminTeacher } = require('../middlewares/roleMiddleware');

/**
 * Dispatches API User requests to ApiUserController.
 * @param {Object} req - HTTP request
 * @param {Object} res - HTTP response
 * @param {string} pathWithoutPrefix - Normalized route path
 * @returns {Promise<boolean>} True if route matched and handled, false otherwise
 */
async function handleApiUserRoutes(req, res, pathWithoutPrefix) {
  const method = req.method;
  const path = pathWithoutPrefix.toLowerCase();

  // POST /api/register
  if (method === 'POST' && (path === '/api/register' || path === '/register')) {
    await ApiUserController.register(req, res);
    return true;
  }

  // POST /api/login
  if (method === 'POST' && (path === '/api/login' || path === '/login')) {
    await ApiUserController.login(req, res);
    return true;
  }

  // POST /api/logout
  if (method === 'POST' && (path === '/api/logout' || path === '/logout')) {
    await ApiUserController.logout(req, res);
    return true;
  }

  // GET /api/auth/me
  if (method === 'GET' && path === '/api/auth/me') {
    await ApiUserController.me(req, res);
    return true;
  }

  // POST /api/auth/forgot-password
  if (method === 'POST' && path === '/api/auth/forgot-password') {
    await ApiUserController.forgotPassword(req, res);
    return true;
  }

  // POST /api/auth/reset-password
  if (method === 'POST' && path === '/api/auth/reset-password') {
    await ApiUserController.resetPassword(req, res);
    return true;
  }

  // GET /api/admin/roles (View Admin Teacher + 2 Student Admins + student list)
  if (method === 'GET' && path === '/api/admin/roles') {
    await ApiUserController.getAdminRoles(req, res);
    return true;
  }

  // POST /api/admin/student-admins (Strictly Admin Teacher only)
  if (method === 'POST' && path === '/api/admin/student-admins') {
    if (!requireAdminTeacher(req, res)) return true;
    await ApiUserController.updateStudentAdmin(req, res);
    return true;
  }

  // GET /api/users
  if (method === 'GET' && path === '/api/users') {
    await ApiUserController.getAllUsers(req, res);
    return true;
  }

  // POST /api/users (Admin only)
  if (method === 'POST' && path === '/api/users') {
    if (!checkRole(req, res, ['admin'])) return true;
    await ApiUserController.createUser(req, res);
    return true;
  }

  // Match /api/users/:id/jobs
  const userJobsMatch = pathWithoutPrefix.match(/^\/api\/users\/([^\/]+)\/jobs$/i);
  if (userJobsMatch) {
    const id = userJobsMatch[1];
    if (method === 'GET') {
      await ApiUserController.getUserJobs(req, res, id);
      return true;
    }
    if (method === 'POST') {
      await ApiUserController.createUserJob(req, res, id);
      return true;
    }
    return false;
  }

  // Match /api/users/:id
  const userWithIdMatch = pathWithoutPrefix.match(/^\/api\/users\/([^\/]+)$/i);
  if (userWithIdMatch) {
    const id = userWithIdMatch[1];

    if (method === 'GET') {
      await ApiUserController.getUserById(req, res, id);
      return true;
    }

    if (method === 'PUT') {
      if (!requireOwnerOrAdmin(req, res, id)) return true;
      await ApiUserController.updateUser(req, res, id);
      return true;
    }

    if (method === 'PATCH') {
      if (!requireOwnerOrAdmin(req, res, id)) return true;
      await ApiUserController.patchUser(req, res, id);
      return true;
    }

    if (method === 'DELETE') {
      if (!requireOwnerOrAdmin(req, res, id)) return true;
      await ApiUserController.deleteUser(req, res, id);
      return true;
    }
  }

  return false;
}

module.exports = {
  handleApiUserRoutes
};
