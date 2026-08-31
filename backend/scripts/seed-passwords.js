/**
 * seed-passwords.js
 * -----------------
 * database/schema.sql inserts the demo users with a placeholder password hash
 * ("$2b$10$abcdefghijklmnopqrstuv"), which is not a valid bcrypt hash and can
 * never match a login attempt. This script replaces every placeholder with a
 * real bcrypt hash of "password123" so the seed accounts can log in.
 *
 * Run:  npm run seed:passwords
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool, query } = require('../src/config/db');

const DEMO_PASSWORD = process.env.SEED_PASSWORD || 'password123';

(async () => {
  try {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    // Only touch rows whose hash is too short to be a real bcrypt hash (60 chars),
    // so passwords set through the register endpoint are left alone.
    const result = await query('UPDATE user SET password_hash = ? WHERE CHAR_LENGTH(password_hash) < 60', [hash]);

    const users = await query('SELECT email, role FROM user ORDER BY user_id');
    console.log(`Updated ${result.affectedRows} account(s). Password for all of them: ${DEMO_PASSWORD}\n`);
    for (const u of users) console.log(`  ${u.role.padEnd(16)} ${u.email}`);
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
