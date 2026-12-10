const apiClassroomController = require('../controllers/apiClassroomController');

async function handleApiClassroomRoutes(req, res, pathWithoutPrefix) {
  const method = req.method;
  const path = pathWithoutPrefix.toLowerCase();

  // GET /api/classroom/overview
  if (method === 'GET' && path === '/api/classroom/overview') {
    await apiClassroomController.getOverview(req, res);
    return true;
  }

  // POST /api/classroom/items (Create assignment or task)
  if (method === 'POST' && path === '/api/classroom/items') {
    await apiClassroomController.createItem(req, res);
    return true;
  }

  // POST /api/classroom/feature (Teacher/Admin spotlights a student project/submission to Main Feed with credit)
  if (method === 'POST' && path === '/api/classroom/feature') {
    await apiClassroomController.featureToFeed(req, res);
    return true;
  }

  // POST /api/classroom/projects (Student publishes a project)
  if (method === 'POST' && path === '/api/classroom/projects') {
    await apiClassroomController.createProject(req, res);
    return true;
  }

  // DELETE /api/classroom/projects/:id
  const projMatch = pathWithoutPrefix.match(/^\/api\/classroom\/projects\/([^\/]+)$/i);
  if (projMatch && method === 'DELETE') {
    await apiClassroomController.deleteProject(req, res, projMatch[1]);
    return true;
  }

  // POST /api/classroom/items/:id/submissions (Student submits work)
  const submitMatch = pathWithoutPrefix.match(/^\/api\/classroom\/items\/([^\/]+)\/submissions$/i);
  if (submitMatch && method === 'POST') {
    await apiClassroomController.submitWork(req, res, submitMatch[1]);
    return true;
  }

  // PUT /api/classroom/submissions/:id/grade (Teacher grades submission)
  const gradeMatch = pathWithoutPrefix.match(/^\/api\/classroom\/submissions\/([^\/]+)\/grade$/i);
  if (gradeMatch && method === 'PUT') {
    await apiClassroomController.gradeSubmission(req, res, gradeMatch[1]);
    return true;
  }

  // DELETE /api/classroom/submissions/:id
  const subDelMatch = pathWithoutPrefix.match(/^\/api\/classroom\/submissions\/([^\/]+)$/i);
  if (subDelMatch && method === 'DELETE') {
    await apiClassroomController.deleteSubmission(req, res, subDelMatch[1]);
    return true;
  }

  // PUT / DELETE /api/classroom/items/:id
  const itemMatch = pathWithoutPrefix.match(/^\/api\/classroom\/items\/([^\/]+)$/i);
  if (itemMatch) {
    if (method === 'PUT') {
      await apiClassroomController.updateItem(req, res, itemMatch[1]);
      return true;
    }
    if (method === 'DELETE') {
      await apiClassroomController.deleteItem(req, res, itemMatch[1]);
      return true;
    }
  }

  return false;
}

module.exports = {
  handleApiClassroomRoutes
};
