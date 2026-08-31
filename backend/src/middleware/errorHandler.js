/**
 * errorHandler.js
 * ---------------
 * One place where every error becomes a JSON response, so the React app can
 * always rely on the shape  { error: "message" }.
 */

/** An error with an HTTP status attached. Thrown by controllers. */
class ApiError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/**
 * Wraps an async controller so a rejected promise reaches Express's error
 * handler instead of hanging the request.
 */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** 404 for any route that did not match. */
function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

/* eslint-disable no-unused-vars */
function errorHandler(err, req, res, next) {
  // MySQL duplicate-key errors are user errors, not server faults.
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'That record already exists' });
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(400).json({ error: 'Related record does not exist or is still in use' });
  }
  if (err.code === 'ECONNREFUSED' && String(err.address || '').length) {
    return res.status(503).json({ error: 'A dependent service is not reachable' });
  }

  const status = err.status || 500;
  if (status >= 500) console.error('[error]', err);

  res.status(status).json({
    error: status >= 500 ? 'Internal server error' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}

module.exports = { ApiError, asyncHandler, notFound, errorHandler };
