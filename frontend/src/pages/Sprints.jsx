/**
 * Sprints.jsx
 * -----------
 * All sprints with their most recent stored risk prediction, forms to add and
 * edit a sprint, and a link into the Sprint Risk Detail screen.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { dataApi } from '../services/api';
import { LoadingState, ErrorState, EmptyState } from '../components/States';
import { RiskBadge } from '../components/Badges';
import FormPanel, { Field, toDateInput } from '../components/FormPanel';
import { PLANNED_POINTS_HELP } from '../components/helpContent';

const STATUS_LABEL = { planned: 'Planned', active: 'Active', completed: 'Completed' };

const BLANK_SPRINT = {
  project_id: '',
  name: '',
  start_date: '',
  end_date: '',
  planned_points: 0,
  status: 'planned',
};

export default function Sprints() {
  const sprints = useApi(() => dataApi.sprints(), []);
  const projects = useApi(() => dataApi.projects(), []);

  const [form, setForm] = useState(BLANK_SPRINT);
  const [open, setOpen] = useState(false);
  // null while adding; the sprint_id being changed while editing.
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const startCreate = () => {
    setForm(BLANK_SPRINT);
    setEditingId(null);
    setOpen(true);
  };

  const startEdit = (sprint) => {
    setForm({
      project_id: sprint.project_id,
      name: sprint.name,
      start_date: toDateInput(sprint.start_date),
      end_date: toDateInput(sprint.end_date),
      planned_points: sprint.planned_points,
      status: sprint.status,
    });
    setEditingId(sprint.sprint_id);
    setOpen(true);
  };

  const save = async () => {
    const payload = {
      ...form,
      project_id: Number(form.project_id),
      planned_points: Number(form.planned_points) || 0,
      // Empty date inputs must be sent as null, not an empty string.
      start_date: form.start_date || null,
      end_date: form.end_date || null,
    };

    if (editingId) await dataApi.updateSprint(editingId, payload);
    else await dataApi.createSprint(payload);

    setOpen(false);
    setEditingId(null);
    setForm(BLANK_SPRINT);
    await sprints.reload();
  };

  /**
   * Deleting a sprint also removes its stored predictions; its tasks survive
   * and fall back to the backlog (the schema sets task.sprint_id to NULL).
   */
  const remove = async (sprint) => {
    if (!window.confirm(`Delete "${sprint.name}"? Its tasks move to the backlog. This cannot be undone.`)) return;
    setError('');
    try {
      await dataApi.deleteSprint(sprint.sprint_id);
      if (editingId === sprint.sprint_id) setOpen(false);
      await sprints.reload();
    } catch (err) {
      setError(err.message);
    }
  };

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight text-ink-900">Sprints</h1>
        <button type="button" className="btn-primary" onClick={startCreate} disabled={!projects.data?.length}>
          New Sprint
        </button>
      </div>

      <FormPanel
        open={open}
        title={editingId ? 'Edit Sprint' : 'New Sprint'}
        submitLabel={editingId ? 'Save Changes' : 'Create Sprint'}
        onSubmit={save}
        onCancel={() => setOpen(false)}
      >
        <Field label="Project" htmlFor="project">
          <select id="project" className="input" value={form.project_id} onChange={set('project_id')} required>
            <option value="">Select a project…</option>
            {projects.data?.map((p) => (
              <option key={p.project_id} value={p.project_id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Sprint name" htmlFor="sprint-name">
          <input id="sprint-name" className="input" value={form.name} onChange={set('name')} required />
        </Field>

        <Field label="Start date" htmlFor="sprint-start" hint="Used for the model's sprint-length feature.">
          <input id="sprint-start" type="date" className="input" value={form.start_date} onChange={set('start_date')} />
        </Field>

        <Field label="End date" htmlFor="sprint-end">
          <input id="sprint-end" type="date" className="input" value={form.end_date} onChange={set('end_date')} />
        </Field>

        <Field
          label="Planned points"
          htmlFor="sprint-points"
          help={PLANNED_POINTS_HELP}
          hint="Total points of the tasks committed — keep it at or below last sprint's velocity."
        >
          <input
            id="sprint-points"
            type="number"
            min="0"
            step="1"
            className="input"
            value={form.planned_points}
            onChange={set('planned_points')}
          />
        </Field>

        <Field label="Status" htmlFor="sprint-status">
          <select id="sprint-status" className="input" value={form.status} onChange={set('status')}>
            <option value="planned">Planned</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
          </select>
        </Field>
      </FormPanel>

      {error && (
        <p className="rounded-md border border-risk-high/25 bg-risk-high/5 px-4 py-2.5 text-sm text-risk-high">{error}</p>
      )}

      {!projects.data?.length && !projects.loading && (
        <p className="rounded-md border border-ink-200 bg-ink-50 px-4 py-3 text-sm text-ink-600">
          Create a project first — every sprint belongs to one.
        </p>
      )}

      <section className="card">
        {sprints.loading && <LoadingState message="Loading sprints…" />}
        {sprints.error && <ErrorState error={sprints.error} onRetry={sprints.reload} />}
        {sprints.data?.length === 0 && <EmptyState message="No sprints yet." />}

        {sprints.data?.length > 0 && (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Sprint</th>
                  <th>Project</th>
                  <th>Dates</th>
                  <th>Points</th>
                  <th>Status</th>
                  <th>Last Prediction</th>
                  <th className="w-44" />
                </tr>
              </thead>
              <tbody>
                {sprints.data.map((sprint) => (
                  <tr key={sprint.sprint_id} className={editingId === sprint.sprint_id ? 'bg-ink-50' : ''}>
                    <td className="font-medium text-ink-900">{sprint.name}</td>
                    <td>{sprint.project_name}</td>
                    <td className="whitespace-nowrap text-xs">
                      {formatDate(sprint.start_date)} → {formatDate(sprint.end_date)}
                    </td>
                    <td>{sprint.planned_points}</td>
                    <td className="text-xs">{STATUS_LABEL[sprint.status] || sprint.status}</td>
                    <td>
                      {sprint.risk_score === null || sprint.risk_score === undefined ? (
                        <span className="text-xs text-ink-400">Not scored yet</span>
                      ) : (
                        <div>
                          <RiskBadge level={sprint.risk_level}>{Math.round(sprint.risk_score * 100)}%</RiskBadge>
                          {/* the stored explanation, so a score never stands alone */}
                          {sprint.risk_explanation && (
                            <p className="mt-1 max-w-md text-xs text-ink-500">{sprint.risk_explanation}</p>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-right">
                      <Link to={`/sprints/${sprint.sprint_id}`} className="text-sm text-ink-700 underline hover:text-ink-900">
                        Risk detail
                      </Link>
                      <button
                        type="button"
                        onClick={() => startEdit(sprint)}
                        className="ml-3 text-xs text-ink-600 underline hover:text-ink-900"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(sprint)}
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

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: '2-digit' });
}
