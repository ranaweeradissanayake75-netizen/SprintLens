/**
 * tc72-audit.js — evidence for TC 7.2 (prediction persistence)
 * Prints the latest risk_prediction row for a sprint and its linked
 * explanation row, proving predictions are written to the database.
 *
 *   node backend/scripts/tc72-audit.js [sprintId]   (defaults to sprint 1)
 */
require('dotenv').config();
const { query, pool } = require('../src/config/db');

const sprintId = process.argv[2] || 1;

(async () => {
  const rows = await query(
    `SELECT rp.prediction_id, rp.sprint_id, rp.risk_score, rp.risk_level,
            rp.prediction, rp.created_at,
            e.explanation_id, e.summary_text, e.top_factors
     FROM risk_prediction rp
     LEFT JOIN explanation e ON e.prediction_id = rp.prediction_id
     WHERE rp.sprint_id = ?
     ORDER BY rp.prediction_id DESC
     LIMIT 1`,
    [sprintId]
  );

  if (!rows.length) {
    console.log(`No risk_prediction rows for sprint ${sprintId}. Run GET /api/sprints/${sprintId}/risk first.`);
  } else {
    const r = rows[0];
    console.log('=== risk_prediction row ===');
    console.log('prediction_id :', r.prediction_id);
    console.log('sprint_id     :', r.sprint_id);
    console.log('risk_score    :', r.risk_score);
    console.log('risk_level    :', r.risk_level);
    console.log('prediction    :', r.prediction);
    console.log('created_at    :', r.created_at);
    console.log('\n=== linked explanation row ===');
    console.log('explanation_id:', r.explanation_id);
    console.log('summary_text  :', r.summary_text);
    console.log('top_factors   :', typeof r.top_factors === 'string' ? r.top_factors : JSON.stringify(r.top_factors));
  }
  await pool.end();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
