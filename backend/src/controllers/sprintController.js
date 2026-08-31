/**
 * sprintController.js
 * -------------------
 * CRUD for sprints. The list query also joins the most recent stored risk
 * prediction, which is what the dashboard chart and the "At-Risk Sprints"
 * panel are built from.
 */
const { query, queryOne } = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');

/**
 * Each sprint with its latest risk prediction (if one has been generated).
 * The correlated sub-query picks the newest prediction_id per sprint.
 */
const SELECT_SPRINT = `
  SELECT s.*, p.name AS project_name,
         rp.risk_score, rp.risk_level, rp.prediction, rp.created_at AS risk_generated_at,
         e.summary_text AS risk_explanation
  FROM sprint s
  JOIN project p ON p.project_id = s.project_id
  LEFT JOIN risk_prediction rp
         ON rp.prediction_id = (SELECT MAX(r2.prediction_id) FROM risk_prediction r2
                                WHERE r2.sprint_id = s.sprint_id)
  LEFT JOIN explanation e ON e.prediction_id = rp.prediction_id`;

// GET /api/sprints?project_id=1&status=active
const listSprints = asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.project_id) {
    where.push('s.project_id = ?');
    params.push(req.query.project_id);
  }
  if (req.query.status) {
    where.push('s.status = ?');
    params.push(req.query.status);
  }
  const sql = `${SELECT_SPRINT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY s.start_date DESC`;
  res.json(await query(sql, params));
});

// GET /api/sprints/:id  (includes the sprint's tasks)
const getSprint = asyncHandler(async (req, res) => {
  const sprint = await queryOne(`${SELECT_SPRINT} WHERE s.sprint_id = ?`, [req.params.id]);
  if (!sprint) throw new ApiError(404, 'Sprint not found');

  sprint.tasks = await query(
    `SELECT t.*, u.name AS assignee_name
     FROM task t
     LEFT JOIN user u ON u.user_id = t.assignee_id
     WHERE t.sprint_id = ?
     ORDER BY t.task_id`,
    [req.params.id]
  );
  res.json(sprint);
});

// POST /api/sprints
const createSprint = asyncHandler(async (req, res) => {
  const { project_id, name, start_date = null, end_date = null, planned_points = 0, status = 'planned' } = req.body;
  if (!project_id || !name) throw new ApiError(400, 'project_id and name are required');

  const result = await query(
    `INSERT INTO sprint (project_id, name, start_date, end_date, planned_points, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [project_id, name, start_date, end_date, planned_points, status]
  );
  res.status(201).json(await queryOne(`${SELECT_SPRINT} WHERE s.sprint_id = ?`, [result.insertId]));
});

// PUT /api/sprints/:id
const updateSprint = asyncHandler(async (req, res) => {
  const fields = [];
  const values = [];
  for (const col of ['project_id', 'name', 'start_date', 'end_date', 'planned_points', 'status']) {
    if (req.body[col] !== undefined) {
      fields.push(`${col} = ?`);
      values.push(req.body[col]);
    }
  }
  if (!fields.length) throw new ApiError(400, 'No fields to update');

  values.push(req.params.id);
  const result = await query(`UPDATE sprint SET ${fields.join(', ')} WHERE sprint_id = ?`, values);
  if (!result.affectedRows) throw new ApiError(404, 'Sprint not found');
  res.json(await queryOne(`${SELECT_SPRINT} WHERE s.sprint_id = ?`, [req.params.id]));
});

// DELETE /api/sprints/:id
const deleteSprint = asyncHandler(async (req, res) => {
  const result = await query('DELETE FROM sprint WHERE sprint_id = ?', [req.params.id]);
  if (!result.affectedRows) throw new ApiError(404, 'Sprint not found');
  res.json({ message: 'Sprint deleted' });
});

module.exports = { listSprints, getSprint, createSprint, updateSprint, deleteSprint, SELECT_SPRINT };
