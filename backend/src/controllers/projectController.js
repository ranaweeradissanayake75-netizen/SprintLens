/**
 * projectController.js
 * --------------------
 * CRUD for projects. Read access is open to any authenticated user; only
 * Admins and Project Managers may create, edit or delete.
 */
const { query, queryOne } = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');

const SELECT_PROJECT = `
  SELECT p.*, u.name AS manager_name, t.name AS team_name,
         (SELECT COUNT(*) FROM sprint s WHERE s.project_id = p.project_id) AS sprint_count
  FROM project p
  LEFT JOIN user u ON u.user_id = p.manager_id
  LEFT JOIN team t ON t.team_id = p.team_id`;

// GET /api/projects
const listProjects = asyncHandler(async (req, res) => {
  res.json(await query(`${SELECT_PROJECT} ORDER BY p.created_at DESC`));
});

// GET /api/projects/:id
const getProject = asyncHandler(async (req, res) => {
  const project = await queryOne(`${SELECT_PROJECT} WHERE p.project_id = ?`, [req.params.id]);
  if (!project) throw new ApiError(404, 'Project not found');
  project.sprints = await query('SELECT * FROM sprint WHERE project_id = ? ORDER BY start_date', [req.params.id]);
  res.json(project);
});

// POST /api/projects
const createProject = asyncHandler(async (req, res) => {
  const { name, description = null, start_date = null, end_date = null, manager_id = null, team_id = null } = req.body;
  if (!name) throw new ApiError(400, 'name is required');

  const result = await query(
    `INSERT INTO project (name, description, start_date, end_date, manager_id, team_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [name, description, start_date, end_date, manager_id, team_id]
  );
  res.status(201).json(await queryOne(`${SELECT_PROJECT} WHERE p.project_id = ?`, [result.insertId]));
});

// PUT /api/projects/:id
const updateProject = asyncHandler(async (req, res) => {
  const fields = [];
  const values = [];
  for (const col of ['name', 'description', 'start_date', 'end_date', 'manager_id', 'team_id']) {
    if (req.body[col] !== undefined) {
      fields.push(`${col} = ?`);
      values.push(req.body[col]);
    }
  }
  if (!fields.length) throw new ApiError(400, 'No fields to update');

  values.push(req.params.id);
  const result = await query(`UPDATE project SET ${fields.join(', ')} WHERE project_id = ?`, values);
  if (!result.affectedRows) throw new ApiError(404, 'Project not found');
  res.json(await queryOne(`${SELECT_PROJECT} WHERE p.project_id = ?`, [req.params.id]));
});

// DELETE /api/projects/:id
const deleteProject = asyncHandler(async (req, res) => {
  const result = await query('DELETE FROM project WHERE project_id = ?', [req.params.id]);
  if (!result.affectedRows) throw new ApiError(404, 'Project not found');
  res.json({ message: 'Project deleted' });
});

module.exports = { listProjects, getProject, createProject, updateProject, deleteProject };
