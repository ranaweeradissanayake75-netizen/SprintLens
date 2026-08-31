/**
 * taskController.js
 * -----------------
 * CRUD for tasks, plus the endpoints the Developer view needs:
 * "my tasks" and a status-only update a developer is allowed to perform on
 * their own task.
 */
const { query, queryOne } = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');

const VALID_STATUS = ['todo', 'in_progress', 'done', 'blocked'];

const SELECT_TASK = `
  SELECT t.*, u.name AS assignee_name, s.name AS sprint_name, p.name AS project_name
  FROM task t
  LEFT JOIN user u    ON u.user_id = t.assignee_id
  LEFT JOIN sprint s  ON s.sprint_id = t.sprint_id
  LEFT JOIN project p ON p.project_id = t.project_id`;

// GET /api/tasks?sprint_id=&project_id=&assignee_id=&status=
const listTasks = asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  for (const col of ['sprint_id', 'project_id', 'assignee_id', 'status']) {
    if (req.query[col]) {
      where.push(`t.${col} = ?`);
      params.push(req.query[col]);
    }
  }
  const sql = `${SELECT_TASK} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY t.task_id`;
  res.json(await query(sql, params));
});

// GET /api/tasks/my — the logged-in developer's own tasks
const myTasks = asyncHandler(async (req, res) => {
  res.json(await query(`${SELECT_TASK} WHERE t.assignee_id = ? ORDER BY t.status, t.task_id`, [req.user.user_id]));
});

// GET /api/tasks/:id
const getTask = asyncHandler(async (req, res) => {
  const task = await queryOne(`${SELECT_TASK} WHERE t.task_id = ?`, [req.params.id]);
  if (!task) throw new ApiError(404, 'Task not found');
  res.json(task);
});

// POST /api/tasks
const createTask = asyncHandler(async (req, res) => {
  const {
    project_id, title, sprint_id = null, description = null, type = 'Task',
    story_points = 0, status = 'todo', assignee_id = null, required_skills = null,
  } = req.body;

  if (!project_id || !title) throw new ApiError(400, 'project_id and title are required');
  if (!VALID_STATUS.includes(status)) throw new ApiError(400, `status must be one of: ${VALID_STATUS.join(', ')}`);

  const result = await query(
    `INSERT INTO task (sprint_id, project_id, title, description, type, story_points, status, assignee_id, required_skills)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [sprint_id, project_id, title, description, type, story_points, status, assignee_id, required_skills]
  );
  res.status(201).json(await queryOne(`${SELECT_TASK} WHERE t.task_id = ?`, [result.insertId]));
});

// PUT /api/tasks/:id
const updateTask = asyncHandler(async (req, res) => {
  const task = await queryOne('SELECT * FROM task WHERE task_id = ?', [req.params.id]);
  if (!task) throw new ApiError(404, 'Task not found');

  // A Developer may only touch the status of a task assigned to them.
  if (req.user.role === 'Developer') {
    if (Number(task.assignee_id) !== Number(req.user.user_id)) {
      throw new ApiError(403, 'You can only update tasks assigned to you');
    }
    const editable = Object.keys(req.body).every((k) => k === 'status');
    if (!editable) throw new ApiError(403, 'Developers may only change the task status');
  }

  const fields = [];
  const values = [];
  for (const col of ['sprint_id', 'project_id', 'title', 'description', 'type', 'story_points', 'status', 'assignee_id', 'required_skills']) {
    if (req.body[col] !== undefined) {
      if (col === 'status' && !VALID_STATUS.includes(req.body[col])) {
        throw new ApiError(400, `status must be one of: ${VALID_STATUS.join(', ')}`);
      }
      fields.push(`${col} = ?`);
      values.push(req.body[col]);
    }
  }
  if (!fields.length) throw new ApiError(400, 'No fields to update');

  values.push(req.params.id);
  await query(`UPDATE task SET ${fields.join(', ')} WHERE task_id = ?`, values);
  res.json(await queryOne(`${SELECT_TASK} WHERE t.task_id = ?`, [req.params.id]));
});

// DELETE /api/tasks/:id
const deleteTask = asyncHandler(async (req, res) => {
  const result = await query('DELETE FROM task WHERE task_id = ?', [req.params.id]);
  if (!result.affectedRows) throw new ApiError(404, 'Task not found');
  res.json({ message: 'Task deleted' });
});

module.exports = { listTasks, myTasks, getTask, createTask, updateTask, deleteTask };
