/**
 * WorkloadDashboard.jsx — screen E (wf_workload.png)
 *
 * Left: a horizontal bar per developer showing load against capacity, with
 * overloaded developers marked. Right: the "Overload Alerts" panel saying who
 * is overloaded and why.
 */
import { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import { aiApi, dataApi } from '../services/api';
import { LoadingState, ErrorState, EmptyState } from '../components/States';
import HelpPopover from '../components/HelpPopover';
import { UTILISATION_HELP, IMBALANCE_HELP } from '../components/helpContent';

const LEVEL_STYLES = {
  Overloaded: 'bg-risk-high',
  'At capacity': 'bg-ink-700',
  Balanced: 'bg-ink-500',
  Underutilised: 'bg-ink-300',
};

export default function WorkloadDashboard() {
  const teams = useApi(() => dataApi.teams(), []);
  const [teamId, setTeamId] = useState(null);

  // Default to the first team once the list arrives.
  useEffect(() => {
    if (!teamId && teams.data?.length) setTeamId(teams.data[0].team_id);
  }, [teams.data, teamId]);

  const workload = useApi(() => aiApi.workload(teamId), [teamId], { skip: !teamId });

  if (teams.loading) {
    return (
      <div className="card">
        <LoadingState message="Loading teams…" />
      </div>
    );
  }
  if (teams.error) {
    return (
      <div className="card">
        <ErrorState error={teams.error} onRetry={teams.reload} />
      </div>
    );
  }
  if (!teams.data?.length) {
    return (
      <div className="card">
        <EmptyState message="No teams have been created yet." hint="Workload analysis runs on a team." />
      </div>
    );
  }

  const developers = workload.data?.developers || [];
  const alerts = workload.data?.alerts || [];
  // Bars are drawn against 150% of capacity so an overload is visibly past the line.
  const scaleMax = Math.max(1.5, ...developers.map((d) => d.utilisation || 0));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink-900">Team Workload Analysis</h1>
          {workload.data?.sprint && (
            <p className="mt-1 text-sm text-ink-500">Analysing sprint: {workload.data.sprint.name}</p>
          )}
        </div>

        <select
          className="input w-56"
          value={teamId || ''}
          onChange={(e) => setTeamId(Number(e.target.value))}
          aria-label="Select team"
        >
          {teams.data.map((team) => (
            <option key={team.team_id} value={team.team_id}>
              {team.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* --- load per developer --- */}
        <section className="card lg:col-span-2">
          <div className="card-header flex items-center gap-2">
            <h2 className="card-title">Load per Developer</h2>
            <HelpPopover title="How utilisation is calculated" ariaLabel="How utilisation is calculated">
              {UTILISATION_HELP}
            </HelpPopover>
          </div>
          <div className="card-body">
            {workload.loading && <LoadingState message="Analysing workload…" />}
            {workload.error && <ErrorState error={workload.error} onRetry={workload.reload} />}

            {workload.data && developers.length === 0 && (
              <EmptyState message="This team has no developers with assigned work." />
            )}

            {workload.data && developers.length > 0 && (
              <>
                <ul className="space-y-5">
                  {developers.map((dev) => {
                    const percent = Math.round((dev.utilisation || 0) * 100);
                    const width = Math.min(100, ((dev.utilisation || 0) / scaleMax) * 100);
                    const overloaded = dev.level === 'Overloaded';

                    return (
                      <li key={dev.developer_id}>
                        <div className="flex items-center gap-4">
                          <span className="w-32 shrink-0 truncate text-sm text-ink-700">{dev.name}</span>

                          <div className="flex flex-1 items-center gap-3">
                            <div className="relative h-7 flex-1 overflow-hidden rounded bg-ink-100">
                              <div
                                className={`h-full rounded ${LEVEL_STYLES[dev.level] || 'bg-ink-500'}`}
                                style={{ width: `${width}%` }}
                              />
                              {/* the 100%-of-capacity line */}
                              <div
                                className="absolute inset-y-0 border-l border-dashed border-ink-400"
                                style={{ left: `${(1 / scaleMax) * 100}%` }}
                                title="100% of capacity"
                              />
                            </div>

                            <span className="w-12 shrink-0 text-right text-sm font-medium text-ink-800">{percent}%</span>
                            {overloaded && (
                              <span className="w-4 shrink-0 text-lg font-bold leading-none text-risk-high" title="Overloaded">
                                !
                              </span>
                            )}
                            {!overloaded && <span className="w-4 shrink-0" />}
                          </div>
                        </div>

                        {/* the reason, in words, for every bar */}
                        <p className="ml-36 mt-1 text-xs text-ink-500">{dev.explanation}</p>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-6 rounded-md border border-ink-200 bg-ink-50 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-ink-700">Team balance</span>
                    <HelpPopover title="Imbalance score" ariaLabel="What the imbalance score means">
                      {IMBALANCE_HELP}
                    </HelpPopover>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-ink-700">
                    {workload.data.explanation} (imbalance score {workload.data.imbalance_score}, where 0 is
                    perfectly even; team average utilisation{' '}
                    {Math.round((workload.data.team_mean_utilisation || 0) * 100)}%.)
                  </p>
                </div>
              </>
            )}
          </div>
        </section>

        {/* --- overload alerts --- */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Overload Alerts</h2>
          </div>
          <div className="card-body space-y-3">
            {workload.loading && <LoadingState message="Checking…" />}
            {workload.data && alerts.length === 0 && (
              <EmptyState message="No developer is over capacity." hint="An alert is raised above 115% of capacity." />
            )}
            {alerts.map((alert) => (
              <div
                key={alert.developer_id}
                className={`rounded-md border px-4 py-3 ${
                  alert.severity === 'high'
                    ? 'border-risk-high/25 bg-risk-high/5'
                    : 'border-risk-medium/25 bg-risk-medium/5'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-ink-900">{alert.name} — overloaded</p>
                  <span className="text-xs uppercase tracking-wide text-ink-500">{alert.severity}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-600">{alert.message}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
