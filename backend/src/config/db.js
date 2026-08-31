/**
 * db.js
 * -----
 * Single MySQL connection pool shared by the whole application.
 * Using a pool (rather than one connection) means concurrent requests do not
 * queue behind each other, and dropped connections are replaced automatically.
 */
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'sprint_risk_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // DECIMAL columns come back as strings by default; we want numbers in JSON.
  decimalNumbers: true,
  dateStrings: ['DATE'],
});

/**
 * Convenience wrapper: runs a query and returns only the rows.
 * @param {string} sql    parameterised SQL (use ? placeholders — never string concat)
 * @param {Array}  params values bound to the placeholders
 */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/** Runs a query and returns the first row (or null). */
async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows.length ? rows[0] : null;
}

/** Verifies the database is reachable at start-up so failures are obvious. */
async function testConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
  } finally {
    conn.release();
  }
}

module.exports = { pool, query, queryOne, testConnection };
