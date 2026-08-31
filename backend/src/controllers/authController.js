/**
 * authController.js
 * -----------------
 * Registration, login and "who am I". Passwords are stored only as bcrypt
 * hashes — the plain password never reaches the database or the logs.
 */
const bcrypt = require('bcryptjs');
const { query, queryOne } = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');
const { signToken } = require('../middleware/auth');

const VALID_ROLES = ['Admin', 'ProjectManager', 'Developer'];
const SALT_ROUNDS = 10;

/** Fields safe to send back to the client (never the password hash). */
const PUBLIC_USER_FIELDS =
  'user_id, name, email, role, status, skills, capacity_points, availability, created_at';

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role = 'Developer', skills = null, capacity_points = 20, availability = 1.0 } = req.body;

  if (!name || !email || !password) {
    throw new ApiError(400, 'name, email and password are required');
  }
  if (password.length < 6) {
    throw new ApiError(400, 'Password must be at least 6 characters');
  }
  if (!VALID_ROLES.includes(role)) {
    throw new ApiError(400, `role must be one of: ${VALID_ROLES.join(', ')}`);
  }

  const existing = await queryOne('SELECT user_id FROM user WHERE email = ?', [email]);
  if (existing) throw new ApiError(409, 'An account with that email already exists');

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const result = await query(
    `INSERT INTO user (name, email, password_hash, role, skills, capacity_points, availability)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name, email, passwordHash, role, skills, capacity_points, availability]
  );

  const user = await queryOne(`SELECT ${PUBLIC_USER_FIELDS} FROM user WHERE user_id = ?`, [result.insertId]);
  res.status(201).json({ user, token: signToken(user) });
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new ApiError(400, 'email and password are required');

  const user = await queryOne('SELECT * FROM user WHERE email = ?', [email]);
  // Same message for "no such user" and "wrong password" so the endpoint cannot
  // be used to discover which email addresses are registered.
  if (!user) throw new ApiError(401, 'Invalid email or password');
  if (user.status !== 'active') throw new ApiError(403, 'This account is inactive');

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw new ApiError(401, 'Invalid email or password');

  delete user.password_hash;
  res.json({ user, token: signToken(user) });
});

// GET /api/auth/me
const me = asyncHandler(async (req, res) => {
  const user = await queryOne(`SELECT ${PUBLIC_USER_FIELDS} FROM user WHERE user_id = ?`, [req.user.user_id]);
  if (!user) throw new ApiError(404, 'User no longer exists');
  res.json(user);
});

module.exports = { register, login, me, PUBLIC_USER_FIELDS, VALID_ROLES, SALT_ROUNDS };
