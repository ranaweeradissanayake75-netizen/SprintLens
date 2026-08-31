/**
 * Reports.jsx
 * -----------
 * Burnout risk (AI feature 5) per developer, with the factors behind each
 * score and the recommended action.
 */
import { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import { aiApi, dataApi } from '../services/api';
import { LoadingState, ErrorState, EmptyState } from '../components/States';
import { RiskBadge } from '../components/Badges';
import HelpPopover from '../components/HelpPopover';
import { BURNOUT_HELP } from '../components/helpContent';

export default function Reports() {
  const teams = useApi(() => dataApi.teams(), []);
  const [teamId, setTeamId] = useState(null);

  useEffect(() => {
    if (!teamId && teams.data?.length) setTeamId(teams.data[0].team_id);
  }, [teams.data, teamId]);

  const burnout = useApi(() => aiApi.burnout(teamId), [teamId], { skip: !teamId });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink-900">Reports — Burnout Risk</h1>
          <p className="mt-1 text-sm text-ink-500">
            Sustained overload across recent sprints, not a single busy week.
          </p>
        </div>

        {teams.data?.length > 0 && (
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
        )}
      </div>

      <section className="card">
        <div className="card-header flex items-center gap-2">
          <h2 className="card-title">Developer Burnout Risk</h2>
          <HelpPopover title="How burnout risk is calculated" ariaLabel="How burnout risk is calculated">
            {BURNOUT_HELP}
          </HelpPopover>
        </div>
        <div className="card-body space-y-4">
          {(teams.loading || burnout.loading) && <LoadingState message="Analysing sprint history…" />}
          {burnout.error && <ErrorState error={burnout.error} onRetry={burnout.reload} />}

          {burnout.data?.developers?.length === 0 && (
            <EmptyState message={burnout.data.explanation || 'No sprint history available for this team.'} />
          )}

          {burnout.data?.developers?.map((dev) => (
            <article key={dev.developer_id} className="rounded-md border border-ink-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-medium text-ink-900">{dev.name}</p>
                <div className="flex items-center gap-3">
                  <div className="h-2.5 w-40 overflow-hidden rounded-full bg-ink-100">
                    <div
                      className={`h-full ${
                        dev.risk_level === 'High'
                          ? 'bg-risk-high'
                          : dev.risk_level === 'Medium'
                          ? 'bg-risk-medium'
                          : 'bg-risk-low'
                      }`}
                      style={{ width: `${Math.round(dev.burnout_risk_score * 100)}%` }}
                    />
                  </div>
                  <RiskBadge level={dev.risk_level}>
                    {dev.risk_level} · {Math.round(dev.burnout_risk_score * 100)}%
                  </RiskBadge>
                </div>
              </div>

              {/* the explanation is always shown, never just the score */}
              <p className="mt-3 text-sm leading-relaxed text-ink-700">{dev.explanation}</p>

              {dev.contributing_factors?.length > 0 && (
                <ul className="mt-2 list-inside list-disc text-sm text-ink-600">
                  {dev.contributing_factors.map((factor) => (
                    <li key={factor}>{factor}</li>
                  ))}
                </ul>
              )}

              <p className="mt-3 rounded-md border border-ink-200 bg-ink-50 px-3.5 py-2 text-sm text-ink-700">
                <span className="font-semibold">Recommended: </span>
                {dev.recommendation}
              </p>
            </article>
          ))}

          {burnout.data?.method && (
            <p className="pt-2 text-xs text-ink-500">Method: {burnout.data.method}</p>
          )}
        </div>
      </section>
    </div>
  );
}
