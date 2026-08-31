/**
 * Projects.jsx
 * ------------
 * Project list with forms to add and edit one. A project is the top of the
 * hierarchy: projects hold sprints, sprints hold tasks.
 */
import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { dataApi } from '../services/api';
import { LoadingState, ErrorState, EmptyState } from '../components/States';
import FormPanel, { Field, toDateInput } from '../components/FormPanel';

const BLANK_PROJECT = { name: '', description: '', start_date: '', end_date: '', manager_id: '', team_id: '' };

export default function Projects() {
  const projects = useApi(() => dataApi.projects(), []);
  const teams = useApi(() => dataApi.teams(), []);
  const managers = useApi(() => dataApi.users({ role: 'ProjectManager' }), []);

  const [form, setForm] = useState(BLANK_PROJECT);
  const [open, setOpen] = useState(false);
  // null while adding; the project_id being changed while editing.
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const startCreate = () => {
    setForm(BLANK_PROJECT);
    setEditingId(null);
    setOpen(true);
  };

  const startEdit = (project) => {
    setForm({
      name: project.name,
      description: project.description || '',
      start_date: toDateInput(project.start_date),
      end_date: toDateInput(project.end_date),
      manager_id: project.manager_id || '',
      team_id: project.team_id || '',
    });
    setEditingId(project.project_id);
    setOpen(true);
  };

  const save = async () => {
    const payload = {
      ...form,
      // Empty inputs must be sent as null, not an empty string.
      description: form.description || null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      manager_id: form.manager_id ? Number(form.manager_id) : null,
      team_id: form.team_id ? Number(form.team_id) : null,
    };

    if (editingId) await dataApi.updateProject(editingId, payload);
    else await dataApi.createProject(payload);

    setOpen(false);
    setEditingId(null);
    setForm(BLANK_PROJECT);
    await projects.reload();
  };

  /** Deleting a project cascades to its sprints and tasks — hence the warning. */
  const remove = async (project) => {
    if (!window.confirm(`Delete "${project.name}"? All of its sprints and tasks are deleted too.`)) return;
    setError('');
    try {
      await dataApi.deleteProject(project.project_id);
      if (editingId === project.project_id) setOpen(false);
      await projects.reload();
    } catch (err) {
      setError(err.message);
    }
  };

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight text-ink-900">Projects</h1>
        <button type="button" className="btn-primary" onClick={startCreate}>
          New Project
        </button>
      </div>

      <FormPanel
        open={open}
        title={editingId ? 'Edit Project' : 'New Project'}
        submitLabel={editingId ? 'Save Changes' : 'Create Project'}
        onSubmit={save}
        onCancel={() => setOpen(false)}
      >
        <Field label="Name" htmlFor="project-name" wide>
          <input id="project-name" className="input" value={form.name} onChange={set('name')} required />
        </Field>

        <Field label="Description" htmlFor="project-desc" wide>
          <textarea id="project-desc" rows={2} className="input" value={form.description} onChange={set('description')} />
        </Field>

        <Field label="Start date" htmlFor="project-start">
          <input id="project-start" type="date" className="input" value={form.start_date} onChange={set('start_date')} />
        </Field>

        <Field label="End date" htmlFor="project-end">
          <input id="project-end" type="date" className="input" value={form.end_date} onChange={set('end_date')} />
        </Field>

        <Field label="Project manager" htmlFor="project-manager">
          <select id="project-manager" className="input" value={form.manager_id} onChange={set('manager_id')}>
            <option value="">None</option>
            {managers.data?.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Team"
          htmlFor="project-team"
          hint="Required for the workload, burnout and assignment features to work on this project."
        >
          <select id="project-team" className="input" value={form.team_id} onChange={set('team_id')}>
            <option value="">None</option>
            {teams.data?.map((t) => (
              <option key={t.team_id} value={t.team_id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
      </FormPanel>

      {error && (
        <p className="rounded-md border border-risk-high/25 bg-risk-high/5 px-4 py-2.5 text-sm text-risk-high">{error}</p>
      )}

      <section className="card">
        {projects.loading && <LoadingState message="Loading projects…" />}
        {projects.error && <ErrorState error={projects.error} onRetry={projects.reload} />}
        {projects.data?.length === 0 && <EmptyState message="No projects yet." />}

        {projects.data?.length > 0 && (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Manager</th>
                  <th>Team</th>
                  <th>Dates</th>
                  <th>Sprints</th>
                  <th className="w-28" />
                </tr>
              </thead>
              <tbody>
                {projects.data.map((project) => (
                  <tr key={project.project_id} className={editingId === project.project_id ? 'bg-ink-50' : ''}>
                    <td>
                      <p className="font-medium text-ink-900">{project.name}</p>
                      {project.description && <p className="text-xs text-ink-500">{project.description}</p>}
                    </td>
                    <td>{project.manager_name || <span className="text-ink-400">—</span>}</td>
                    <td>
                      {project.team_name || <span className="text-xs text-risk-medium">No team — AI features limited</span>}
                    </td>
                    <td className="whitespace-nowrap text-xs">
                      {formatDate(project.start_date)} → {formatDate(project.end_date)}
                    </td>
                    <td>{project.sprint_count}</td>
                    <td className="whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => startEdit(project)}
                        className="text-xs text-ink-600 underline hover:text-ink-900"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(project)}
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
