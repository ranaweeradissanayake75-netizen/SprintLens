/**
 * server.js
 * ---------
 * Entry point. Checks the database is reachable before listening, so a
 * misconfigured .env fails loudly instead of at the first request.
 */
require('dotenv').config();

const app = require('./app');
const { testConnection } = require('./config/db');

const PORT = process.env.PORT || 5000;

(async () => {
  try {
    await testConnection();
    console.log(`[db]  connected to ${process.env.DB_NAME} at ${process.env.DB_HOST}:${process.env.DB_PORT}`);
  } catch (err) {
    console.error('[db]  CONNECTION FAILED —', err.message);
    console.error('      Check DB_HOST / DB_USER / DB_PASSWORD in backend/.env and that MySQL is running.');
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`[api] listening on http://localhost:${PORT}`);
    console.log(`[ai]  proxying to ${process.env.AI_SERVICE_URL || 'http://localhost:8000'}`);
  });
})();
