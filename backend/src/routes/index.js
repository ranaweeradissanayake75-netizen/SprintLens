/**
 * routes/index.js
 * ---------------
 * Mounts every route group under /api and defines who may call what.
 *
 * Role rules used throughout:
 *   Admin           — everything, including user management
 *   ProjectManager  — projects, sprints, tasks, all AI features
 *   Developer       — read-only, plus status updates on their own tasks
 */
const express = require('express');

const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const auth = require('../controllers/authController');
const users = require('../controllers/userController');
const teams = require('../controllers/teamController');
const projects = require('../controllers/projectController');
const sprints = require('../controllers/sprintController');
const tasks = require('../controllers/taskController');
const ai = require('../controllers/aiController');
const aiClient = require('../services/aiClient');

const router = express.Router();

// Shorthand: only managers and admins may change planning data.
const manager = requireRole('Admin', 'ProjectManager');
const adminOnly = requireRole('Admin');

/* ---------------------------------------------------------------- health */
router.get(
  '/health',
  asyncHandler(async (req, res) => {
    // Reports on both dependencies so a broken setup is easy to diagnose.
    const status = { api: 'ok', database: 'unknown', ai_service: 'unknown' };
    try {
      await require('../config/db').testConnection();
      status.database = 'ok';
    } catch (e) {
      status.database = `unreachable: ${e.code || e.message}`;
    }
    try {
      await aiClient.health();
      status.ai_service = 'ok';
    } catch (e) {
      status.ai_service = `unreachable at ${aiClient.BASE_URL}`;
    }
    res.json(status);
  })
);

/* ------------------------------------------------------------------ auth */
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.get('/auth/me', authenticate, auth.me);

/* ----------------------------------------------------------------- users */
router.get('/users', authenticate, users.listUsers);
router.get('/users/:id', authenticate, users.getUser);
// A Project Manager may add Developers; the controller blocks them from
// creating Admin or Project Manager accounts.
router.post('/users', authenticate, manager, users.createUser);
router.put('/users/:id', authenticate, users.updateUser); // self-edit allowed, checked inside
router.delete('/users/:id', authenticate, adminOnly, users.deleteUser);

/* ----------------------------------------------------------------- teams */
router.get('/teams', authenticate, teams.listTeams);
router.get('/teams/:id', authenticate, teams.getTeam);
router.post('/teams', authenticate, manager, teams.createTeam);
router.put('/teams/:id', authenticate, manager, teams.updateTeam);
router.delete('/teams/:id', authenticate, adminOnly, teams.deleteTeam);
router.post('/teams/:id/members', authenticate, manager, teams.addMember);
router.delete('/teams/:id/members/:userId', authenticate, manager, teams.removeMember);

// AI features scoped to a team
router.get('/teams/:id/workload', authenticate, ai.getTeamWorkload);
router.get('/teams/:id/burnout', authenticate, ai.getTeamBurnout);

/* -------------------------------------------------------------- projects */
router.get('/projects', authenticate, projects.listProjects);
router.get('/projects/:id', authenticate, projects.getProject);
router.post('/projects', authenticate, manager, projects.createProject);
router.put('/projects/:id', authenticate, manager, projects.updateProject);
router.delete('/projects/:id', authenticate, manager, projects.deleteProject);

/* --------------------------------------------------------------- sprints */
router.get('/sprints', authenticate, sprints.listSprints);
router.get('/sprints/:id', authenticate, sprints.getSprint);
router.post('/sprints', authenticate, manager, sprints.createSprint);
router.put('/sprints/:id', authenticate, manager, sprints.updateSprint);
router.delete('/sprints/:id', authenticate, manager, sprints.deleteSprint);

// AI features scoped to a sprint
router.get('/sprints/:id/risk', authenticate, ai.getSprintRisk);
router.get('/sprints/:id/risk/history', authenticate, ai.getSprintRiskHistory);
router.get('/sprints/:id/priorities', authenticate, ai.getSprintPriorities);
router.get('/sprints/:id/assignments', authenticate, manager, ai.getSprintAssignments);

/* ----------------------------------------------------------------- tasks */
// '/tasks/my' must be declared before '/tasks/:id' or 'my' is read as an id.
router.get('/tasks/my', authenticate, tasks.myTasks);
router.get('/tasks', authenticate, tasks.listTasks);
router.get('/tasks/:id', authenticate, tasks.getTask);
router.post('/tasks', authenticate, manager, tasks.createTask);
router.put('/tasks/:id', authenticate, tasks.updateTask); // developers limited to status, checked inside
router.delete('/tasks/:id', authenticate, manager, tasks.deleteTask);
router.get('/tasks/:id/priority', authenticate, ai.getTaskPriority);

/* ----------------------------------------------------------- assignments */
router.get('/assignments', authenticate, ai.listAssignments);
router.post('/assignments/approve', authenticate, manager, ai.approveAssignment);

/* -------------------------------------------------- dashboard & my stuff */
router.get('/dashboard', authenticate, ai.getDashboard);
router.get('/me/workload', authenticate, ai.getMyWorkload);

module.exports = router;
