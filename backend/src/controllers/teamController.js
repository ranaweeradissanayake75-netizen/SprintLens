/**
 * teamController.js
 * -----------------
 * Teams and their members. The workload and burnout features both operate on a
 * team, so `getTeam` returns the members with the capacity fields the AI
 * service needs.
 */
const { query, queryOne } = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');

// GET /api/teams
const listTeams = asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT t.team_id, t.name, t.created_at, COUNT(tm.user_id) AS member_count
     FROM team t
     LEFT JOIN team_member tm ON tm.team_id = t.team_id
     GROUP BY t.team_id
     ORDER BY t.name`
  );
  res.json(rows);
});

// GET /api/teams/:id  (includes members)
const getTeam = asyncHandler(async (req, res) => {
  const team = await queryOne('SELECT * FROM team WHERE team_id = ?', [req.params.id]);
  if (!team) throw new ApiError(404, 'Team not found');

  team.members = await query(
    `SELECT u.user_id, u.name, u.email, u.role, u.skills, u.capacity_points, u.availability
     FROM team_member tm
     JOIN user u ON u.user_id = tm.user_id
     WHERE tm.team_id = ?
     ORDER BY u.name`,
    [req.params.id]
  );
  res.json(team);
});

// POST /api/teams
const createTeam = asyncHandler(async (req, res) => {
  const { name, member_ids = [] } = req.body;
  if (!name) throw new ApiError(400, 'name is required');

  const result = await query('INSERT INTO team (name) VALUES (?)', [name]);
  for (const userId of member_ids) {
    await query('INSERT IGNORE INTO team_member (team_id, user_id) VALUES (?, ?)', [result.insertId, userId]);
  }
  res.status(201).json(await queryOne('SELECT * FROM team WHERE team_id = ?', [result.insertId]));
});

// PUT /api/teams/:id
const updateTeam = asyncHandler(async (req, res) => {
  const { name } = req.body;
  if (!name) throw new ApiError(400, 'name is required');
  const result = await query('UPDATE team SET name = ? WHERE team_id = ?', [name, req.params.id]);
  if (!result.affectedRows) throw new ApiError(404, 'Team not found');
  res.json(await queryOne('SELECT * FROM team WHERE team_id = ?', [req.params.id]));
});

// DELETE /api/teams/:id
const deleteTeam = asyncHandler(async (req, res) => {
  const result = await query('DELETE FROM team WHERE team_id = ?', [req.params.id]);
  if (!result.affectedRows) throw new ApiError(404, 'Team not found');
  res.json({ message: 'Team deleted' });
});

// POST /api/teams/:id/members   { user_id }
const addMember = asyncHandler(async (req, res) => {
  const { user_id } = req.body;
  if (!user_id) throw new ApiError(400, 'user_id is required');
  await query('INSERT IGNORE INTO team_member (team_id, user_id) VALUES (?, ?)', [req.params.id, user_id]);
  res.status(201).json({ message: 'Member added' });
});

// DELETE /api/teams/:id/members/:userId
const removeMember = asyncHandler(async (req, res) => {
  const result = await query('DELETE FROM team_member WHERE team_id = ? AND user_id = ?', [
    req.params.id,
    req.params.userId,
  ]);
  if (!result.affectedRows) throw new ApiError(404, 'That user is not in this team');
  res.json({ message: 'Member removed' });
});

module.exports = { listTeams, getTeam, createTeam, updateTeam, deleteTeam, addMember, removeMember };
