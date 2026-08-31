/**
 * Tasks.jsx
 * ---------
 * All tasks with filters and forms to add and edit one. The AI priority is
 * shown with its reason behind an [i], and a manager can assign a task to a
 * developer directly from the table (the alternative to accepting an AI
 * suggestion on the Task Prioritization screen).
 */
import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { dataApi } from '../services/api';
import { LoadingState, ErrorState, EmptyState } from '../components/States';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { WhyButton } from '../components/Explanation';
import FormPanel, { Field } from '../components/FormPanel';
import { STORY_POINTS_HELP, REQUIRED_SKILLS_HELP } from '../components/helpContent';

const TASK_TYPES = ['Task', 'Story', 'Bug', 'Improvement', 'Sub-task', 'New Feature'];

const BLANK_TASK = {
  project_id: '',
  sprint_id: '',
  title: '',
  description: '',
  type: 'Task',
  story_points: 0,
  status: 'todo',
  assignee_id: '',
  required_skills: '',
};

export default function Tasks() {
  const [statusFilter, setStatusFilter] = useState('');
  const [sprintFilter, setSprintFilter] = useState('');

  const [form, setForm] = useState(BLANK_TASK);
  const [open, setOpen] = useState(false);
  // null while adding; the task_id being changed while editing.
  const [editingId, setEditingId] = useState(null);
  const [savingRow, setSavingRow] = useState(null);
  const [rowError, setRowError] = useState('');

  const sprints = useApi(() => dataApi.sprints(), []);
  const projects = useApi(() => dataApi.projects(), []);
  const developers = useApi(() => dataApi.users({ role: 'Developer' }), []);
  const tasks = useApi(
    () =>
      dataApi.tasks({
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(sprintFilter ? { sprint_id: sprintFilter } : {}),
      }),
    [statusFilter, sprintFilter]
  );

  const startCreate = () => {
    setForm(BLANK_TASK);
    setEditingId(null);
    setOpen(true);
  };

  const startEdit = (task) => {
    setForm({
      project_id: task.project_id,
      sprint_id: task.sprint_id || '',
      title: task.title,
      description: task.description || '',
      type: task.type || 'Task',
      story_points: task.story_points,
      status: task.status,
      assignee_id: task.assignee_id || '',
      required_skills: task.required_skills || '',
    });
    setEditingId(task.task_id);
    setOpen(true);
  };

  const save = async () => {
    const payload = {
      ...form,
      project_id: Number(form.project_id),
      // Optional foreign keys must be null rather than an empty string.
      sprint_id: form.sprint_id ? Number(form.sprint_id) : null,
      assignee_id: form.assignee_id ? Number(form.assignee_id) : null,
      story_points: Number(form.story_points) || 0,
      description: form.description || null,
      required_skills: form.required_skills || null,
    };

    if (editingId) await dataApi.updateTask(editingId, payload);
    else await dataApi.createTask(payload);

    setOpen(false);
    setEditingId(null);
    setForm(BLANK_TASK);
    await tasks.reload();
  };

  /** Remove a task. Confirmed first because it cannot be undone. */
  const remove = async (task) => {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    setSavingRow(task.task_id);
    setRowError('');
    try {
      await dataApi.deleteTask(task.task_id);
      if (editingId === task.task_id) setOpen(false);
      await tasks.reload();
    } catch (err) {
      setRowError(err.message);
    } finally {
      setSavingRow(null);
    }
  };

  /** Assign (or unassign) a task straight from the table. */
  const assign = async (task, assigneeId) => {
    setSavingRow(task.task_id);
    setRowError('');
    try {
      await dataApi.updateTask(task.task_id, { assignee_id: assigneeId ? Number(assigneeId) : null });
      await tasks.reload();
    } catch (err) {
      setRowError(err.message);
    } finally {
      setSavingRow(null);
    }
  };

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  // Only offer sprints that belong to the project chosen in the form.
  const sprintsForProject = (sprints.data || []).filter(
    (s) => !form.project_id || String(s.project_id) === String(form.project_id)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-ink-900">Tasks</h1>

        <div className="flex flex-wrap items-center gap-3">
          <select
            className="input w-44"
            value={sprintFilter}
            onChange={(e) => setSprintFilter(e.target.value)}
            aria-label="Filter by sprint"
          >
            <option value="">All sprints</option>
            {sprints.data?.map((s) => (
              <option key={s.sprint_id} value={s.sprint_id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            className="input w-40"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="done">Done</option>
            <option value="blocked">Blocked</option>
          </select>

          <button type="button" className="btn-primary" onClick={startCreate} disabled={!projects.data?.length}>
            New Task
          </button>
        </div>
      </div>

      <FormPanel
        open={open}
        title={editingId ? 'Edit Task' : 'New Task'}
        submitLabel={editingId ? 'Save Changes' : 'Create Task'}
        onSubmit={save}
        onCancel={() => setOpen(false)}
      >
        <Field label="Project" htmlFor="task-project">
          <select id="task-project" className="input" value={form.project_id} onChange={set('project_id')} required>
            <option value="">Select a project…</option>
            {projects.data?.map((p) => (
              <option key={p.project_id} value={p.project_id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Sprint" htmlFor="task-sprint" hint="Leave empty to put the task in the backlog.">
          <select id="task-sprint" className="input" value={form.sprint_id} onChange={set('sprint_id')}>
            <option value="">Backlog (no sprint)</option>
            {sprintsForProject.map((s) => (
              <option key={s.sprint_id} value={s.sprint_id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Title" htmlFor="task-title" wide>
          <input id="task-title" className="input" value={form.title} onChange={set('title')} required />
        </Field>

        <Field
          label="Description"
          htmlFor="task-desc"
          wide
          hint="Length feeds the model's description-complexity feature."
        >
          <textarea id="task-desc" rows={2} className="input" value={form.description} onChange={set('description')} />
        </Field>

        <Field label="Type" htmlFor="task-type">
          <select id="task-type" className="input" value={form.type} onChange={set('type')}>
            {TASK_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Story points"
          htmlFor="task-points"
          help={STORY_POINTS_HELP}
          hint="Use the scale 1, 2, 3, 5, 8, 13 — see the ? for how to choose."
        >
          <input
            id="task-points"
            type="number"
            min="0"
            step="1"
            className="input"
            value={form.story_points}
            onChange={set('story_points')}
          />
        </Field>

        <Field label="Status" htmlFor="task-status">
          <select id="task-status" className="input" value={form.status} onChange={set('status')}>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="done">Done</option>
            <option value="blocked">Blocked</option>
          </select>
        </Field>

        <Field label="Assignee" htmlFor="task-assignee" hint="Leave empty to let the AI suggest one.">
          <select id="task-assignee" className="input" value={form.assignee_id} onChange={set('assignee_id')}>
            <option value="">Unassigned</option>
            {developers.data?.map((d) => (
              <option key={d.user_id} value={d.user_id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Required skills"
          htmlFor="task-skills"
          wide
          help={REQUIRED_SKILLS_HELP}
          hint="Comma separated, e.g. python,sql — this is what the assignment feature matches against."
        >
          <input
            id="task-skills"
            className="input"
            placeholder="python,sql"
            value={form.required_skills}
            onChange={set('required_skills')}
          />
        </Field>
      </FormPanel>

      {rowError && (
        <p className="rounded-md border border-risk-high/25 bg-risk-high/5 px-4 py-2.5 text-sm text-risk-high">{rowError}</p>
      )}

      <section className="card">
        {tasks.loading && <LoadingState message="Loading tasks…" />}
        {tasks.error && <ErrorState error={tasks.error} onRetry={tasks.reload} />}
        {tasks.data?.length === 0 && <EmptyState message="No tasks match these filters." />}

        {tasks.data?.length > 0 && (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Sprint</th>
                  <th className="w-48">Assignee</th>
                  <th>Points</th>
                  <th>Status</th>
                  <th>Priority</th>
                  <th className="w-28" />
                </tr>
              </thead>
              <tbody>
                {tasks.data.map((task) => (
                  <tr key={task.task_id} className={editingId === task.task_id ? 'bg-ink-50' : ''}>
                    <td>
                      <p className="font-medium text-ink-900">{task.title}</p>
                      <p className="text-xs text-ink-500">
                        {task.type}
                        {task.required_skills ? ` · needs ${task.required_skills}` : ''}
                      </p>
                    </td>
                    <td className="text-xs">{task.sprint_name || <span className="text-ink-400">Backlog</span>}</td>
                    <td>
                      {/* assign directly, without going through the AI suggestion */}
                      <select
                        className="input py-1.5 text-xs"
                        value={task.assignee_id || ''}
                        disabled={savingRow === task.task_id}
                        onChange={(e) => assign(task, e.target.value)}
                        aria-label={`Assign ${task.title}`}
                      >
                        <option value="">Unassigned</option>
                        {developers.data?.map((d) => (
                          <option key={d.user_id} value={d.user_id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{task.story_points}</td>
                    <td>
                      <StatusBadge status={task.status} />
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <PriorityBadge priority={task.priority_level} />
                        {task.priority_explanation && (
                          <WhyButton title={task.title} explanation={task.priority_explanation} />
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => startEdit(task)}
                        disabled={savingRow === task.task_id}
                        className="text-xs text-ink-600 underline hover:text-ink-900"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(task)}
                        disabled={savingRow === task.task_id}
                        className="ml-3 text-xs text-ink-500 underline hover:text-risk-high"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
