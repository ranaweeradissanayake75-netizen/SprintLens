/**
 * userController.js
 * -----------------
 * CRUD for users. Listing developers is needed by the assignment and workload
 * features, so Project Managers can read users; only Admins can modify them.
 */
const bcrypt = require('bcryptjs');
const { query, queryOne } = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');
const { PUBLIC_USER_FIELDS, VALID_ROLES, SALT_ROUNDS } = require('./authController');

// GET /api/users?role=Developer
const listUsers = asyncHandler(async (req, res) => {
  const { role } = req.query;
  if (role && !VALID_ROLES.includes(role)) throw new ApiError(400, 'Unknown role filter');

  const rows = role
    ? await query(`SELECT ${PUBLIC_USER_FIELDS} FROM user WHERE role = ? ORDER BY name`, [role])
    : await query(`SELECT ${PUBLIC_USER_FIELDS} FROM user ORDER BY role, name`);
  res.json(rows);
});

// GET /api/users/:id
const getUser = asyncHandler(async (req, res) => {
  const user = await queryOne(`SELECT ${PUBLIC_USER_FIELDS} FROM user WHERE user_id = ?`, [req.params.id]);
  if (!user) throw new ApiError(404, 'User not found');
  res.json(user);
});

/**
 * POST /api/users — same as register, but without issuing a token.
 *
 * A Project Manager needs to be able to add developers to their team, so they
 * may create Developer accounts. Creating another Admin or Project Manager
 * stays restricted to an Admin.
 */
const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role = 'Developer', skills = null, capacity_points = 20, availability = 1.0 } = req.body;
  if (!name || !email || !password) throw new ApiError(400, 'name, email and password are required');
  if (!VALID_ROLES.includes(role)) throw new ApiError(400, `role must be one of: ${VALID_ROLES.join(', ')}`);
  if (role !== 'Developer' && req.user.role !== 'Admin') {
    throw new ApiError(403, 'Only an Admin can create Admin or Project Manager accounts');
  }
  if (password.length < 6) throw new ApiError(400, 'Password must be at least 6 characters');

  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  const result = await query(
    `INSERT INTO user (name, email, password_hash, role, skills, capacity_points, availability)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name, email, hash, role, skills, capacity_points, availability]
  );
  const user = await queryOne(`SELECT ${PUBLIC_USER_FIELDS} FROM user WHERE user_id = ?`, [result.insertId]);
  res.status(201).json(user);
});

/**
 * PUT /api/users/:id
 *
 * Who may edit whom:
 *   - anyone            → their own profile
 *   - Admin             → every account, including role and status
 *   - ProjectManager    → Developer accounts, because capacity, availability
 *                         and skills are planning data the manager owns; they
 *                         drive the workload, burnout and assignment features
 *
 * A Project Manager still cannot change anyone's role or status, cannot touch
 * another manager's or admin's account, and cannot reset someone's password.
 */
const updateUser = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const existing = await queryOne('SELECT user_id, role FROM user WHERE user_id = ?', [id]);
  if (!existing) throw new ApiError(404, 'User not found');

  const isSelf = Number(req.user.user_id) === Number(id);
  const isAdmin = req.user.role === 'Admin';
  const managesThisUser = req.user.role === 'ProjectManager' && existing.role === 'Developer';

  if (!isSelf && !isAdmin && !managesThisUser) {
    throw new ApiError(403, 'You do not have permission to edit this account');
  }

  const { name, email, role, status, skills, capacity_points, availability, password } = req.body;
  if (role && !VALID_ROLES.includes(role)) throw new ApiError(400, 'Invalid role');
  // Only an Admin can change roles or activate/deactivate accounts.
  if ((role !== undefined || status !== undefined) && !isAdmin) {
    throw new ApiError(403, 'Only an Admin can change role or status');
  }
  // A password may only be set by the account holder or an Admin.
  if (password && !isSelf && !isAdmin) {
    throw new ApiError(403, 'Only the account holder or an Admin can change a password');
  }

  const fields = [];
  const values = [];
  const set = (col, val) => { if (val !== undefined) { fields.push(`${col} = ?`); values.push(val); } };
  set('name', name);
  set('email', email);
  set('role', role);
  set('status', status);
  set('skills', skills);
  set('capacity_points', capacity_points);
  set('availability', availability);
  if (password) {
    fields.push('password_hash = ?');
    values.push(await bcrypt.hash(password, SALT_ROUNDS));
  }
  if (!fields.length) throw new ApiError(400, 'No fields to update');

  values.push(id);
  await query(`UPDATE user SET ${fields.join(', ')} WHERE user_id = ?`, values);
  res.json(await queryOne(`SELECT ${PUBLIC_USER_FIELDS} FROM user WHERE user_id = ?`, [id]));
});

// DELETE /api/users/:id
const deleteUser = asyncHandler(async (req, res) => {
  const result = await query('DELETE FROM user WHERE user_id = ?', [req.params.id]);
  if (!result.affectedRows) throw new ApiError(404, 'User not found');
  res.json({ message: 'User deleted' });
});

module.exports = { listUsers, getUser, createUser, updateUser, deleteUser };
