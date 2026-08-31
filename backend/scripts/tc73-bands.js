/**
 * tc73-bands.js — evidence for TC 7.3 (risk level bands)
 * For every sprint's latest stored prediction, prints the probability, the
 * level and the verdict, and re-derives them from the documented bands so the
 * screenshot shows the rule holding: High>=0.70, Medium>=0.40, else Low;
 * at-risk>=0.50.
 *
 *   node backend/scripts/tc73-bands.js
 */
require('dotenv').config();
const { query, pool } = require('../src/config/db');

const band = (p) => (p >= 0.7 ? 'High' : p >= 0.4 ? 'Medium' : 'Low');
const verdict = (p) => (p >= 0.5 ? 'at-risk' : 'on-track');

(async () => {
  const rows = await query(
    `SELECT s.sprint_id, s.name, rp.risk_score, rp.risk_level, rp.prediction
     FROM sprint s
     JOIN risk_prediction rp ON rp.prediction_id = (
        SELECT MAX(prediction_id) FROM risk_prediction WHERE sprint_id = s.sprint_id)
     ORDER BY rp.risk_score DESC`
  );

  console.log('sprint              score  level    (expected)  verdict   (expected)  OK');
  console.log('-'.repeat(78));
  for (const r of rows) {
    const p = Number(r.risk_score);
    const okLevel = r.risk_level === band(p);
    const okVerdict = r.prediction === verdict(p);
    console.log(
      r.name.padEnd(18),
      p.toFixed(3).padStart(6),
      String(r.risk_level).padEnd(8),
      band(p).padEnd(11),
      String(r.prediction).padEnd(9),
      verdict(p).padEnd(11),
      okLevel && okVerdict ? 'PASS' : 'FAIL'
    );
  }
  await pool.end();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
