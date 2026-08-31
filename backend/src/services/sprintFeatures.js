/**
 * sprintFeatures.js
 * -----------------
 * Turns rows in our MySQL schema into the 15-number feature vector that the
 * trained sprint-risk model expects (see SprintIn in ai-service/main.py).
 *
 * The model was trained on a public Jira dataset, so a few of its features do
 * not map one-to-one onto our schema. Each derivation is documented below —
 * this mapping is part of the project write-up, so it is deliberately explicit
 * rather than clever.
 *
 *   no_*  fields  = a COUNT of tasks
 *   vel_* fields  = a SUM of story points for the same set of tasks
 */
const { query, queryOne } = require('../config/db');
const { ApiError } = require('../middleware/errorHandler');

/** Whole days between two dates; defaults to a 10-day (2-week) sprint. */
function sprintLengthInDays(start, end) {
  if (!start || !end) return 10;
  const ms = new Date(end).getTime() - new Date(start).getTime();
  const days = Math.round(ms / 86400000);
  return days > 0 ? days : 10;
}

const points = (rows) => rows.reduce((sum, t) => sum + Number(t.story_points || 0), 0);

/**
 * Builds the feature vector for one sprint.
 * @returns {{sprint: object, features: object, tasks: Array}}
 */
async function buildSprintFeatures(sprintId) {
  const sprint = await queryOne(
    `SELECT s.*, p.manager_id, p.team_id
     FROM sprint s JOIN project p ON p.project_id = s.project_id
     WHERE s.sprint_id = ?`,
    [sprintId]
  );
  if (!sprint) throw new ApiError(404, 'Sprint not found');

  const tasks = await query('SELECT * FROM task WHERE sprint_id = ?', [sprintId]);

  // --- scope at start vs. scope added mid-sprint -------------------------
  // A task created on or before the sprint start date was part of the original
  // commitment; anything created later was added while the sprint was running.
  const startMs = sprint.start_date ? new Date(sprint.start_date).getTime() : 0;
  let plannedAtStart = tasks.filter((t) => new Date(t.created_at).getTime() <= startMs);
  let addedMidSprint = tasks.filter((t) => new Date(t.created_at).getTime() > startMs);

  // Fallback for imported or seeded data: if *every* task carries a created_at
  // later than the sprint start (which happens when historical sprints are
  // loaded into the database after the fact), the timestamps say nothing about
  // when scope was agreed. Treating all of it as mid-sprint additions would
  // wrongly inflate the risk, so we treat it as the original commitment.
  if (plannedAtStart.length === 0 && tasks.length > 0) {
    plannedAtStart = tasks;
    addedMidSprint = [];
  }

  // --- scope removed ------------------------------------------------------
  // Our schema sets task.sprint_id to NULL when a task is pulled out of a
  // sprint, so removed work is approximated by backlog tasks in the same
  // project that were created before this sprint started.
  const removed = await query(
    `SELECT story_points FROM task
     WHERE project_id = ? AND sprint_id IS NULL AND created_at <= ?`,
    [sprint.project_id, sprint.start_date || new Date()]
  );

  // --- current board state ------------------------------------------------
  // 'blocked' work has not started and has not finished, so it counts as to-do.
  const todo = tasks.filter((t) => t.status === 'todo' || t.status === 'blocked');
  const inProgress = tasks.filter((t) => t.status === 'in_progress');
  const done = tasks.filter((t) => t.status === 'done');

  // --- people -------------------------------------------------------------
  const teamRow = sprint.team_id
    ? await queryOne('SELECT COUNT(*) AS n FROM team_member WHERE team_id = ?', [sprint.team_id])
    : { n: 0 };
  const adminRow = sprint.team_id
    ? await queryOne(
        `SELECT COUNT(*) AS n FROM team_member tm JOIN user u ON u.user_id = tm.user_id
         WHERE tm.team_id = ? AND u.role IN ('Admin','ProjectManager')`,
        [sprint.team_id]
      )
    : { n: 0 };

  const teamMembers = Number(teamRow?.n || 0);
  // The project manager counts as an admin on the board even if they are not a
  // team_member row.
  const admins = Number(adminRow?.n || 0) + (sprint.manager_id ? 1 : 0);

  const features = {
    planday: sprintLengthInDays(sprint.start_date, sprint.end_date),

    no_issue_starttime: plannedAtStart.length,
    vel_starttime: points(plannedAtStart),

    no_issue_added: addedMidSprint.length,
    vel_added: points(addedMidSprint),

    no_issue_removed: removed.length,
    vel_removed: points(removed),

    no_issuetodo: todo.length,
    vel_todo: points(todo),

    no_issueinprogress: inProgress.length,
    vel_inprogress: points(inProgress),

    no_issuedone: done.length,
    vel_done: points(done),

    no_admin: admins || 1,
    no_teammember: teamMembers || 1,
  };

  return { sprint, features, tasks };
}

/**
 * Maps our `task` rows onto the TaskIn shape the priority model expects.
 * Fields our schema does not track (comment counts, issue links, version
 * changes) stay at the model's default of 0 — documented here because it
 * affects how the SHAP explanations read.
 */
function taskToModelInput(task) {
  return {
    id: task.task_id,
    title: task.title,
    type: task.type || 'Task',
    story_points: Number(task.story_points || 0),
    assignee_id: task.assignee_id,
    status: task.status,
    required_skills: splitSkills(task.required_skills),
    // A rough proxy for "how complex is the description to read".
    gunning_fog: descriptionComplexity(task.description),
    // 'blocked' is the only dependency signal our schema carries.
    no_blockedby: task.status === 'blocked' ? 1 : 0,
  };
}

/** "python,api" -> ["python","api"] */
function splitSkills(csv) {
  if (!csv) return [];
  return String(csv)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Longer descriptions are treated as harder to read. */
function descriptionComplexity(description) {
  const len = (description || '').length;
  if (len > 400) return 'hard';
  if (len > 120) return 'medium';
  return 'easy';
}

/** Maps a `user` row onto the DeveloperIn shape (workload / assignment). */
function developerToModelInput(user, assignedPoints = 0) {
  return {
    id: user.user_id,
    name: user.name,
    capacity_points: Number(user.capacity_points || 20),
    availability: Number(user.availability ?? 1),
    assigned_points: Number(assignedPoints),
    skills: splitSkills(user.skills),
  };
}

module.exports = {
  buildSprintFeatures,
  taskToModelInput,
  developerToModelInput,
  splitSkills,
  sprintLengthInDays,
};
