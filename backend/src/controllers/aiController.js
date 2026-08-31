/**
 * aiController.js
 * ---------------
 * The bridge between MySQL and the Python AI service.
 *
 * Every route here follows the same three steps:
 *   1. read the relevant rows from MySQL and shape them the way the model expects
 *   2. call the Python service
 *   3. persist the result (so predictions are auditable) and return it, always
 *      including the explanation
 */
const { query, queryOne } = require('../config/db');
const { ApiError, asyncHandler } = require('../middleware/errorHandler');
const ai = require('../services/aiClient');
const {
  buildSprintFeatures,
  taskToModelInput,
  developerToModelInput,
  sprintLengthInDays,
} = require('../services/sprintFeatures');

/* ------------------------------------------------------------------ *
 * FEATURE 1 — sprint risk
 * GET /api/sprints/:id/risk
 * ------------------------------------------------------------------ */
const getSprintRisk = asyncHandler(async (req, res) => {
  const sprintId = req.params.id;
  const { sprint, features, tasks } = await buildSprintFeatures(sprintId);

  const prediction = await ai.predictSprintRisk(features);

  // Persist the prediction and its explanation so the sprint has a history.
  const inserted = await query(
    `INSERT INTO risk_prediction (sprint_id, risk_score, risk_level, prediction)
     VALUES (?, ?, ?, ?)`,
    [sprintId, prediction.risk_probability, prediction.risk_level, prediction.prediction]
  );
  await query(
    `INSERT INTO explanation (prediction_id, summary_text, top_factors) VALUES (?, ?, ?)`,
    [inserted.insertId, prediction.explanation, JSON.stringify(prediction.top_factors)]
  );

  res.json({
    sprint: {
      sprint_id: sprint.sprint_id,
      name: sprint.name,
      start_date: sprint.start_date,
      end_date: sprint.end_date,
      planned_points: sprint.planned_points,
      status: sprint.status,
    },
    prediction_id: inserted.insertId,
    risk_probability: prediction.risk_probability,
    risk_percent: Math.round(prediction.risk_probability * 100),
    risk_level: prediction.risk_level,
    prediction: prediction.prediction,
    explanation: prediction.explanation,
    top_factors: prediction.top_factors,
    // Shown in the UI so the marker can see exactly what the model was fed.
    features_used: features,
    task_count: tasks.length,
  });
});

/** GET /api/sprints/:id/risk/history — previously stored predictions. */
const getSprintRiskHistory = asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT rp.prediction_id, rp.risk_score, rp.risk_level, rp.prediction, rp.created_at,
            e.summary_text, e.top_factors
     FROM risk_prediction rp
     LEFT JOIN explanation e ON e.prediction_id = rp.prediction_id
     WHERE rp.sprint_id = ?
     ORDER BY rp.created_at DESC
     LIMIT 20`,
    [req.params.id]
  );
  res.json(rows);
});

/* ------------------------------------------------------------------ *
 * FEATURE 2 — task prioritization
 * GET /api/sprints/:id/priorities
 * ------------------------------------------------------------------ */
const getSprintPriorities = asyncHandler(async (req, res) => {
  const sprintId = req.params.id;
  const sprint = await queryOne('SELECT * FROM sprint WHERE sprint_id = ?', [sprintId]);
  if (!sprint) throw new ApiError(404, 'Sprint not found');

  const tasks = await query(
    `SELECT t.*, u.name AS assignee_name FROM task t
     LEFT JOIN user u ON u.user_id = t.assignee_id
     WHERE t.sprint_id = ?`,
    [sprintId]
  );
  if (!tasks.length) return res.json({ sprint_id: Number(sprintId), sprint_name: sprint.name, ranked_tasks: [] });

  const result = await ai.prioritizeTasks(tasks.map(taskToModelInput));

  // Save the AI output back onto each task so other screens can show it.
  const byId = new Map(tasks.map((t) => [t.task_id, t]));
  for (const r of result.ranked_tasks) {
    await query(
      'UPDATE task SET priority_level = ?, priority_score = ?, priority_explanation = ? WHERE task_id = ?',
      [r.priority, r.confidence, r.explanation, r.task_id]
    );
    const task = byId.get(r.task_id);
    r.assignee_id = task?.assignee_id ?? null;
    r.assignee_name = task?.assignee_name ?? null;
    r.story_points = task ? Number(task.story_points) : null;
    r.status = task?.status ?? null;
    r.type = task?.type ?? null;
  }

  res.json({ sprint_id: Number(sprintId), sprint_name: sprint.name, ranked_tasks: result.ranked_tasks });
});

/** POST /api/tasks/:id/priority — explanation for a single task (Developer view). */
const getTaskPriority = asyncHandler(async (req, res) => {
  const task = await queryOne('SELECT * FROM task WHERE task_id = ?', [req.params.id]);
  if (!task) throw new ApiError(404, 'Task not found');

  // A developer may only ask about their own task.
  if (req.user.role === 'Developer' && Number(task.assignee_id) !== Number(req.user.user_id)) {
    throw new ApiError(403, 'You can only view priorities for your own tasks');
  }

  const result = await ai.predictTaskPriority(taskToModelInput(task));
  await query(
    'UPDATE task SET priority_level = ?, priority_score = ?, priority_explanation = ? WHERE task_id = ?',
    [result.priority, result.confidence, result.explanation, task.task_id]
  );
  res.json({ task_id: task.task_id, title: task.title, ...result });
});

/* ------------------------------------------------------------------ *
 * FEATURE 4 — assignment suggestions
 * GET /api/sprints/:id/assignments
 * ------------------------------------------------------------------ */
const getSprintAssignments = asyncHandler(async (req, res) => {
  const sprintId = req.params.id;
  const sprint = await queryOne(
    `SELECT s.*, p.team_id FROM sprint s JOIN project p ON p.project_id = s.project_id WHERE s.sprint_id = ?`,
    [sprintId]
  );
  if (!sprint) throw new ApiError(404, 'Sprint not found');

  const allTasks = await query('SELECT * FROM task WHERE sprint_id = ?', [sprintId]);

  // By default we only suggest for work that has nobody on it yet;
  // ?all=true re-evaluates every task in the sprint.
  const includeAssigned = String(req.query.all || '') === 'true';
  const tasks = includeAssigned ? allTasks : allTasks.filter((t) => !t.assignee_id);

  const developers = await getTeamDevelopers(sprint.team_id);
  if (!developers.length) throw new ApiError(400, 'This project has no team members to assign work to');

  // Current load per developer, so suggestions respect who is already busy.
  const loadByDev = new Map();
  for (const t of allTasks) {
    if (t.assignee_id) {
      loadByDev.set(t.assignee_id, (loadByDev.get(t.assignee_id) || 0) + Number(t.story_points || 0));
    }
  }

  const payload = {
    tasks: tasks.map(taskToModelInput),
    developers: developers.map((d) => developerToModelInput(d, loadByDev.get(d.user_id) || 0)),
  };

  const result = tasks.length ? await ai.suggestAssignments(payload) : { suggestions: [], method: null };

  res.json({
    sprint_id: Number(sprintId),
    sprint_name: sprint.name,
    unassigned_count: allTasks.filter((t) => !t.assignee_id).length,
    ...result,
  });
});

/* ------------------------------------------------------------------ *
 * POST /api/assignments/approve
 * The manager accepts a suggestion: log it and set the task's assignee.
 * ------------------------------------------------------------------ */
const approveAssignment = asyncHandler(async (req, res) => {
  const { task_id, user_id, match_score = null, explanation = null, suggested_by = 'ai' } = req.body;
  if (!task_id || !user_id) throw new ApiError(400, 'task_id and user_id are required');

  const task = await queryOne('SELECT task_id FROM task WHERE task_id = ?', [task_id]);
  if (!task) throw new ApiError(404, 'Task not found');
  const user = await queryOne('SELECT user_id, name FROM user WHERE user_id = ?', [user_id]);
  if (!user) throw new ApiError(404, 'User not found');

  const inserted = await query(
    `INSERT INTO assignment (task_id, user_id, match_score, explanation, suggested_by, approved)
     VALUES (?, ?, ?, ?, ?, TRUE)`,
    [task_id, user_id, match_score, explanation, suggested_by]
  );
  await query('UPDATE task SET assignee_id = ? WHERE task_id = ?', [user_id, task_id]);

  res.status(201).json({
    assignment_id: inserted.insertId,
    task_id: Number(task_id),
    user_id: Number(user_id),
    assignee_name: user.name,
    match_score,
    explanation,
    message: `Task assigned to ${user.name}`,
  });
});

/** GET /api/assignments?task_id= — audit log of approved assignments. */
const listAssignments = asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.task_id) {
    where.push('a.task_id = ?');
    params.push(req.query.task_id);
  }
  const rows = await query(
    `SELECT a.*, t.title AS task_title, u.name AS developer_name
     FROM assignment a
     JOIN task t ON t.task_id = a.task_id
     JOIN user u ON u.user_id = a.user_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY a.assigned_at DESC LIMIT 100`,
    params
  );
  res.json(rows);
});

/* ------------------------------------------------------------------ *
 * FEATURE 3 — workload analysis
 * GET /api/teams/:id/workload[?sprint_id=]
 * ------------------------------------------------------------------ */
const getTeamWorkload = asyncHandler(async (req, res) => {
  const teamId = req.params.id;
  const developers = await getTeamDevelopers(teamId);
  if (!developers.length) throw new ApiError(404, 'Team not found or has no members');

  // Analyse a specific sprint if asked, otherwise the team's active sprint.
  const sprint = req.query.sprint_id
    ? await queryOne('SELECT * FROM sprint WHERE sprint_id = ?', [req.query.sprint_id])
    : await queryOne(
        `SELECT s.* FROM sprint s
         JOIN project p ON p.project_id = s.project_id
         WHERE p.team_id = ? AND s.status = 'active'
         ORDER BY s.start_date DESC LIMIT 1`,
        [teamId]
      );

  const tasks = sprint
    ? await query('SELECT * FROM task WHERE sprint_id = ?', [sprint.sprint_id])
    : await query(
        `SELECT t.* FROM task t JOIN project p ON p.project_id = t.project_id WHERE p.team_id = ?`,
        [teamId]
      );

  const result = await ai.analyzeWorkload({
    developers: developers.map((d) => developerToModelInput(d)),
    tasks: tasks.map(taskToModelInput),
    sprint_days: sprint ? sprintLengthInDays(sprint.start_date, sprint.end_date) : 10,
  });

  // Store the report so workload can be compared sprint to sprint.
  await query(
    `INSERT INTO workload_report (team_id, sprint_id, imbalance_score, load_per_developer, alerts)
     VALUES (?, ?, ?, ?, ?)`,
    [
      teamId,
      sprint ? sprint.sprint_id : null,
      result.imbalance_score,
      JSON.stringify(result.developers),
      JSON.stringify(result.alerts),
    ]
  );

  res.json({
    team_id: Number(teamId),
    sprint: sprint ? { sprint_id: sprint.sprint_id, name: sprint.name } : null,
    ...result,
  });
});

/* ------------------------------------------------------------------ *
 * FEATURE 5 — burnout detection
 * GET /api/teams/:id/burnout
 * ------------------------------------------------------------------ */
const getTeamBurnout = asyncHandler(async (req, res) => {
  const teamId = req.params.id;
  const developers = await getTeamDevelopers(teamId);
  if (!developers.length) throw new ApiError(404, 'Team not found or has no members');

  // Per-developer sprint history, oldest first — the model looks at a trend.
  const history = await query(
    `SELECT d.user_id, d.sprint_id, d.utilisation, d.overtime_hours, d.completed_points,
            d.assigned_points, s.planned_points, s.start_date
     FROM developer_sprint_stat d
     JOIN sprint s ON s.sprint_id = d.sprint_id
     JOIN team_member tm ON tm.user_id = d.user_id
     WHERE tm.team_id = ?
     ORDER BY s.start_date ASC`,
    [teamId]
  );

  const byDev = new Map(developers.map((d) => [d.user_id, { id: d.user_id, name: d.name, sprints: [] }]));
  for (const row of history) {
    byDev.get(row.user_id)?.sprints.push({
      sprint_id: row.sprint_id,
      utilisation: Number(row.utilisation || 0),
      overtime_hours: Number(row.overtime_hours || 0),
      completed_points: Number(row.completed_points || 0),
      // Fall back to what the developer was assigned if the sprint has no plan.
      planned_points: Number(row.assigned_points || row.planned_points || 1) || 1,
    });
  }

  const withHistory = [...byDev.values()].filter((d) => d.sprints.length);
  if (!withHistory.length) {
    return res.json({
      team_id: Number(teamId),
      developers: [],
      method: null,
      explanation: 'No completed sprint history is recorded for this team yet, so burnout risk cannot be assessed.',
    });
  }

  const result = await ai.detectBurnout({ developers: withHistory });
  res.json({ team_id: Number(teamId), ...result });
});

/* ------------------------------------------------------------------ *
 * Developer view — the logged-in developer's own workload.
 * GET /api/me/workload
 * ------------------------------------------------------------------ */
const getMyWorkload = asyncHandler(async (req, res) => {
  const user = await queryOne(
    'SELECT user_id, name, skills, capacity_points, availability FROM user WHERE user_id = ?',
    [req.user.user_id]
  );
  if (!user) throw new ApiError(404, 'User not found');

  const tasks = await query('SELECT * FROM task WHERE assignee_id = ?', [user.user_id]);

  // The same workload analysis the manager sees, run for one person only.
  const result = await ai.analyzeWorkload({
    developers: [developerToModelInput(user)],
    tasks: tasks.map(taskToModelInput),
    sprint_days: 10,
  });

  res.json({ ...(result.developers[0] || {}), task_count: tasks.length });
});

/* ------------------------------------------------------------------ *
 * Dashboard summary — the three KPI cards, the risk chart and the
 * at-risk list on the Project Manager dashboard.
 * GET /api/dashboard
 * ------------------------------------------------------------------ */
const getDashboard = asyncHandler(async (req, res) => {
  // Every sprint that is worth predicting: active or planned.
  const sprints = await query(
    `SELECT s.*, p.name AS project_name FROM sprint s
     JOIN project p ON p.project_id = s.project_id
     WHERE s.status IN ('active','planned')
     ORDER BY s.start_date DESC`
  );

  // The dashboard is opened often, so a prediction made in the last few minutes
  // is reused rather than re-run. ?refresh=true always re-runs the model.
  const forceRefresh = String(req.query.refresh || '') === 'true';
  const CACHE_MINUTES = 5;

  const rows = [];
  const failures = [];
  for (const s of sprints) {
    try {
      const cached = forceRefresh
        ? null
        : await queryOne(
            `SELECT rp.risk_score, rp.risk_level, rp.prediction, e.summary_text, e.top_factors
             FROM risk_prediction rp
             LEFT JOIN explanation e ON e.prediction_id = rp.prediction_id
             WHERE rp.sprint_id = ? AND rp.created_at > (NOW() - INTERVAL ? MINUTE)
             ORDER BY rp.prediction_id DESC LIMIT 1`,
            [s.sprint_id, CACHE_MINUTES]
          );

      let prediction;
      if (cached) {
        prediction = {
          risk_probability: Number(cached.risk_score),
          risk_level: cached.risk_level,
          prediction: cached.prediction,
          explanation: cached.summary_text,
          // MySQL JSON columns come back already parsed by mysql2.
          top_factors: typeof cached.top_factors === 'string' ? JSON.parse(cached.top_factors) : cached.top_factors,
        };
      } else {
        const { features } = await buildSprintFeatures(s.sprint_id);
        prediction = await ai.predictSprintRisk(features);

        // Store it, so the dashboard's numbers and the detail page agree.
        const inserted = await query(
          `INSERT INTO risk_prediction (sprint_id, risk_score, risk_level, prediction) VALUES (?, ?, ?, ?)`,
          [s.sprint_id, prediction.risk_probability, prediction.risk_level, prediction.prediction]
        );
        await query(`INSERT INTO explanation (prediction_id, summary_text, top_factors) VALUES (?, ?, ?)`, [
          inserted.insertId,
          prediction.explanation,
          JSON.stringify(prediction.top_factors),
        ]);
      }

      rows.push({
        sprint_id: s.sprint_id,
        name: s.name,
        project_name: s.project_name,
        status: s.status,
        start_date: s.start_date,
        end_date: s.end_date,
        risk_percent: Math.round(prediction.risk_probability * 100),
        risk_level: prediction.risk_level,
        prediction: prediction.prediction,
        explanation: prediction.explanation,
        top_factors: prediction.top_factors,
        from_cache: Boolean(cached),
      });
    } catch (err) {
      // One failing sprint must not blank the whole dashboard.
      failures.push({ sprint_id: s.sprint_id, name: s.name, error: err.message });
    }
  }

  const atRisk = rows.filter((r) => r.prediction === 'at-risk');
  const avgRisk = rows.length ? Math.round(rows.reduce((sum, r) => sum + r.risk_percent, 0) / rows.length) : 0;

  res.json({
    kpis: {
      active_sprints: rows.filter((r) => r.status === 'active').length,
      at_risk_sprints: atRisk.length,
      avg_risk_percent: avgRisk,
    },
    sprints: rows,
    at_risk_sprints: atRisk.sort((a, b) => b.risk_percent - a.risk_percent),
    failures,
  });
});

/* ------------------------------------------------------------------ *
 * helpers
 * ------------------------------------------------------------------ */

/** Developers belonging to a team, with the capacity fields the models need. */
async function getTeamDevelopers(teamId) {
  if (!teamId) return [];
  return query(
    `SELECT u.user_id, u.name, u.email, u.skills, u.capacity_points, u.availability
     FROM team_member tm JOIN user u ON u.user_id = tm.user_id
     WHERE tm.team_id = ? AND u.role = 'Developer' AND u.status = 'active'
     ORDER BY u.name`,
    [teamId]
  );
}

module.exports = {
  getSprintRisk,
  getSprintRiskHistory,
  getSprintPriorities,
  getTaskPriority,
  getSprintAssignments,
  approveAssignment,
  listAssignments,
  getTeamWorkload,
  getTeamBurnout,
  getMyWorkload,
  getDashboard,
};
