/**
 * Team.jsx
 * --------
 * Where people are managed: create a team, add a developer account, put
 * developers into a team, and edit the capacity / availability / skills that
 * the workload, burnout and assignment features all depend on.
 *
 * Note: this screen is not one of the five wireframes. It was added because
 * without it there is no way to get developers into the system from the UI.
 */
import { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import { dataApi } from '../services/api';
import { LoadingState, ErrorState, EmptyState } from '../components/States';
import FormPanel, { Field } from '../components/FormPanel';
import HelpPopover from '../components/HelpPopover';
import { CAPACITY_HELP, AVAILABILITY_HELP, EFFECTIVE_CAPACITY_HELP } from '../components/helpContent';
import { useAuth } from '../context/AuthContext';

const BLANK_DEV = { name: '', email: '', password: '', skills: '', capacity_points: 20, availability: 1 };

export default function Team() {
  const { user } = useAuth();
  const teams = useApi(() => dataApi.teams(), []);
  const allUsers = useApi(() => dataApi.users({ role: 'Developer' }), []);
  const [teamId, setTeamId] = useState(null);

  useEffect(() => {
    if (!teamId && teams.data?.length) setTeamId(teams.data[0].team_id);
  }, [teams.data, teamId]);

  const team = useApi(() => dataApi.team(teamId), [teamId], { skip: !teamId });

  const [devForm, setDevForm] = useState(BLANK_DEV);
  const [devFormOpen, setDevFormOpen] = useState(false);
  // null while adding a developer; the user_id being changed while editing.
  const [editingDevId, setEditingDevId] = useState(null);
  const [teamName, setTeamName] = useState('');
  const [teamFormOpen, setTeamFormOpen] = useState(false);
  const [memberToAdd, setMemberToAdd] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Developers who exist but are not yet in the selected team.
  const memberIds = new Set((team.data?.members || []).map((m) => m.user_id));
  const availableDevelopers = (allUsers.data || []).filter((u) => !memberIds.has(u.user_id));

  const createTeam = async () => {
    const created = await dataApi.createTeam({ name: teamName });
    setTeamName('');
    setTeamFormOpen(false);
    await teams.reload();
    setTeamId(created.team_id);
  };

  const startCreateDeveloper = () => {
    setDevForm(BLANK_DEV);
    setEditingDevId(null);
    setDevFormOpen(true);
  };

  const startEditDeveloper = (member) => {
    setDevForm({
      name: member.name,
      email: member.email,
      // Blank means "leave the current password alone".
      password: '',
      skills: member.skills || '',
      capacity_points: member.capacity_points,
      availability: member.availability,
    });
    setEditingDevId(member.user_id);
    setDevFormOpen(true);
  };

  const saveDeveloper = async () => {
    const payload = {
      name: devForm.name,
      email: devForm.email,
      skills: devForm.skills || null,
      capacity_points: Number(devForm.capacity_points) || 20,
      availability: Number(devForm.availability),
    };

    if (editingDevId) {
      // Only send a password when one was actually typed.
      if (devForm.password) payload.password = devForm.password;
      await dataApi.updateUser(editingDevId, payload);
      await team.reload();
    } else {
      const created = await dataApi.createUser({ ...payload, password: devForm.password, role: 'Developer' });
      // A new developer is only useful once they are on a team.
      if (teamId) {
        await dataApi.addTeamMember(teamId, created.user_id);
        await team.reload();
      }
    }

    setDevForm(BLANK_DEV);
    setEditingDevId(null);
    setDevFormOpen(false);
    await allUsers.reload();
  };

  const addMember = async () => {
    if (!memberToAdd) return;
    setBusy(true);
    setError('');
    try {
      await dataApi.addTeamMember(teamId, Number(memberToAdd));
      setMemberToAdd('');
      await team.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeMember = async (userId) => {
    setBusy(true);
    setError('');
    try {
      await dataApi.removeTeamMember(teamId, userId);
      await team.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  /** Capacity, availability and skills drive three of the five AI features. */
  const saveMember = async (member, changes) => {
    setBusy(true);
    setError('');
    try {
      await dataApi.updateUser(member.user_id, changes);
      await team.reload();
      await allUsers.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setDev = (field) => (e) => setDevForm({ ...devForm, [field]: e.target.value });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink-900">Team</h1>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-ink-500">
            <span>
              Effective capacity is <span className="font-medium text-ink-700">capacity × availability</span> — the
              denominator behind every utilisation figure in the system.
            </span>
            <HelpPopover title="Effective capacity" ariaLabel="What effective capacity affects">
              {EFFECTIVE_CAPACITY_HELP}
            </HelpPopover>
          </div>
        </div>

        {teams.data?.length > 0 && (
          <select
            className="input w-56"
            value={teamId || ''}
            onChange={(e) => setTeamId(Number(e.target.value))}
            aria-label="Select team"
          >
            {teams.data.map((t) => (
              <option key={t.team_id} value={t.team_id}>
                {t.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <p className="rounded-md border border-risk-high/25 bg-risk-high/5 px-4 py-2.5 text-sm text-risk-high">{error}</p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-primary" onClick={() => setTeamFormOpen((v) => !v)}>
          New Team
        </button>
        <button type="button" className="btn-primary" onClick={startCreateDeveloper}>
          New Developer
        </button>
      </div>

      <FormPanel
        open={teamFormOpen}
        title="New Team"
        submitLabel="Create Team"
        onSubmit={createTeam}
        onCancel={() => setTeamFormOpen(false)}
      >
        <Field label="Team name" htmlFor="team-name" wide>
          <input id="team-name" className="input" value={teamName} onChange={(e) => setTeamName(e.target.value)} required />
        </Field>
      </FormPanel>

      <FormPanel
        open={devFormOpen}
        title={editingDevId ? 'Edit Developer' : 'New Developer'}
        submitLabel={editingDevId ? 'Save Changes' : 'Create Developer'}
        onSubmit={saveDeveloper}
        onCancel={() => setDevFormOpen(false)}
      >
        <Field label="Name" htmlFor="dev-name">
          <input id="dev-name" className="input" value={devForm.name} onChange={setDev('name')} required />
        </Field>

        <Field label="Email" htmlFor="dev-email">
          <input id="dev-email" type="email" className="input" value={devForm.email} onChange={setDev('email')} required />
        </Field>

        <Field
          label="Password"
          htmlFor="dev-password"
          hint={editingDevId ? 'Leave blank to keep the current password.' : 'At least 6 characters.'}
        >
          <input
            id="dev-password"
            type="password"
            className="input"
            value={devForm.password}
            onChange={setDev('password')}
            minLength={6}
            required={!editingDevId}
          />
        </Field>

        <Field
          label="Skills"
          htmlFor="dev-skills"
          hint="Comma separated, e.g. python,react — matched against each task's required skills."
        >
          <input id="dev-skills" className="input" placeholder="python,react" value={devForm.skills} onChange={setDev('skills')} />
        </Field>

        <Field
          label="Capacity (story points)"
          htmlFor="dev-capacity"
          help={CAPACITY_HELP}
          hint="Average points they completed per sprint — not a target."
        >
          <input
            id="dev-capacity"
            type="number"
            min="1"
            step="1"
            className="input"
            value={devForm.capacity_points}
            onChange={setDev('capacity_points')}
          />
        </Field>

        <Field
          label="Availability"
          htmlFor="dev-availability"
          help={AVAILABILITY_HELP}
          hint="Available days ÷ sprint days. 1.0 = full time, 0.6 = 6 days of 10."
        >
          <input
            id="dev-availability"
            type="number"
            min="0.1"
            max="1"
            step="0.1"
            className="input"
            value={devForm.availability}
            onChange={setDev('availability')}
          />
        </Field>
      </FormPanel>

      {teams.data?.length === 0 && !teams.loading && (
        <div className="card">
          <EmptyState message="No teams yet." hint="Create a team first, then add developers to it." />
        </div>
      )}

      {/* --- add an existing developer to this team --- */}
      {teamId && (
        <section className="card">
          <div className="card-header flex flex-wrap items-center justify-between gap-3">
            <h2 className="card-title">{team.data?.name} — Members</h2>

            <div className="flex items-center gap-2">
              <select
                className="input w-56 py-1.5 text-sm"
                value={memberToAdd}
                onChange={(e) => setMemberToAdd(e.target.value)}
                aria-label="Add an existing developer"
              >
                <option value="">Add an existing developer…</option>
                {availableDevelopers.map((d) => (
                  <option key={d.user_id} value={d.user_id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <button type="button" className="btn-secondary py-1.5" onClick={addMember} disabled={!memberToAdd || busy}>
                Add
              </button>
            </div>
          </div>

          {team.loading && <LoadingState message="Loading members…" />}
          {team.error && <ErrorState error={team.error} onRetry={team.reload} />}
          {team.data?.members?.length === 0 && (
            <EmptyState message="This team has no members yet." hint="Add a developer above." />
          )}

          {team.data?.members?.length > 0 && (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Developer</th>
                    <th className="w-64">Skills</th>
                    <th className="w-32">
                      {/* the "?" repeats the guidance from the form, for anyone editing in place */}
                      <span className="flex items-center gap-1.5">
                        Capacity
                        <HelpPopover title="Capacity" ariaLabel="How to decide capacity">
                          {CAPACITY_HELP}
                        </HelpPopover>
                      </span>
                    </th>
                    <th className="w-32">
                      <span className="flex items-center gap-1.5">
                        Availability
                        <HelpPopover title="Availability" ariaLabel="How to decide availability">
                          {AVAILABILITY_HELP}
                        </HelpPopover>
                      </span>
                    </th>
                    <th className="w-32" />
                  </tr>
                </thead>
                <tbody>
                  {team.data.members.map((member) => (
                    <MemberRow
                      key={member.user_id}
                      member={member}
                      busy={busy}
                      highlighted={editingDevId === member.user_id}
                      onSave={saveMember}
                      onEdit={startEditDeveloper}
                      onRemove={removeMember}
                      canRemove={user?.role === 'Admin' || user?.role === 'ProjectManager'}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

/**
 * One editable row. Skills, capacity and availability — the three fields the
 * AI features depend on — are saved as soon as the field loses focus, which is
 * quicker than opening a form. "Edit" opens the full form for name, email and
 * password.
 */
function MemberRow({ member, busy, highlighted, onSave, onEdit, onRemove, canRemove }) {
  const [skills, setSkills] = useState(member.skills || '');
  const [capacity, setCapacity] = useState(member.capacity_points);
  const [availability, setAvailability] = useState(member.availability);

  // Only send a request if the value actually changed.
  const commit = (field, value, original) => {
    if (String(value) === String(original ?? '')) return;
    onSave(member, { [field]: field === 'skills' ? value || null : Number(value) });
  };

  return (
    <tr className={highlighted ? 'bg-ink-50' : ''}>
      <td>
        <p className="font-medium text-ink-900">{member.name}</p>
        <p className="text-xs text-ink-500">{member.email}</p>
      </td>
      <td>
        <input
          className="input py-1.5 text-xs"
          value={skills}
          disabled={busy}
          onChange={(e) => setSkills(e.target.value)}
          onBlur={() => commit('skills', skills, member.skills)}
          placeholder="python,react"
          aria-label={`Skills for ${member.name}`}
        />
      </td>
      <td>
        <input
          type="number"
          min="1"
          step="1"
          className="input py-1.5 text-xs"
          value={capacity}
          disabled={busy}
          onChange={(e) => setCapacity(e.target.value)}
          onBlur={() => commit('capacity_points', capacity, member.capacity_points)}
          aria-label={`Capacity for ${member.name}`}
        />
      </td>
      <td>
        <input
          type="number"
          min="0.1"
          max="1"
          step="0.1"
          className="input py-1.5 text-xs"
          value={availability}
          disabled={busy}
          onChange={(e) => setAvailability(e.target.value)}
          onBlur={() => commit('availability', availability, member.availability)}
          aria-label={`Availability for ${member.name}`}
        />
      </td>
      <td className="whitespace-nowrap text-right">
        <button
          type="button"
          className="text-xs text-ink-600 underline hover:text-ink-900"
          disabled={busy}
          onClick={() => onEdit(member)}
        >
          Edit
        </button>
        {canRemove && (
          <button
            type="button"
            className="ml-3 text-xs text-ink-500 underline hover:text-risk-high"
            disabled={busy}
            onClick={() => onRemove(member.user_id)}
          >
            Remove
          </button>
        )}
      </td>
    </tr>
  );
}
