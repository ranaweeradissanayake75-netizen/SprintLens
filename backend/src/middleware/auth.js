/**
 * auth.js
 * -------
 * JWT authentication and role-based access control.
 *
 *   authenticate      — rejects the request unless a valid Bearer token is present,
 *                       and attaches { user_id, email, role, name } to req.user
 *   requireRole(...)  — rejects the request unless req.user.role is in the allowed list
 */
const jwt = require('jsonwebtoken');
const { ApiError } = require('./errorHandler');

const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production';

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new ApiError(401, 'Missing or malformed Authorization header'));
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    // Distinguish an expired token from a forged one so the UI can react properly.
    const message = err.name === 'TokenExpiredError' ? 'Session expired, please log in again' : 'Invalid token';
    next(new ApiError(401, message));
  }
}

/**
 * Usage: router.post('/', authenticate, requireRole('Admin', 'ProjectManager'), handler)
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'Not authenticated'));
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, `This action requires one of: ${allowedRoles.join(', ')}`));
    }
    next();
  };
}

/** Signs a token for a user row coming out of the `user` table. */
function signToken(user) {
  return jwt.sign(
    { user_id: user.user_id, email: user.email, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
}

module.exports = { authenticate, requireRole, signToken };
