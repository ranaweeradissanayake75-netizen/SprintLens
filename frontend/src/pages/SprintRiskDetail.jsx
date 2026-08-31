/**
 * SprintRiskDetail.jsx — screen C (wf_risk.png)
 *
 * The most important screen for the project: the predicted risk as a circular
 * gauge on the left, the SHAP explanation ("Why? — Top Risk Factors") on the
 * right, and the sprint's tasks underneath.
 */
import { Link, useParams } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { aiApi, dataApi } from '../services/api';
import { LoadingState, ErrorState, EmptyState } from '../components/States';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import RiskGauge from '../components/RiskGauge';
import FactorBars from '../components/FactorBars';
import { WhyButton } from '../components/Explanation';

export default function SprintRiskDetail() {
  const { id } = useParams();

  // The sprint (with its tasks) and the prediction load independently, so the
  // task table can appear while the model is still thinking.
  const sprint = useApi(() => dataApi.sprint(id), [id]);
  const risk = useApi(() => aiApi.sprintRisk(id), [id]);

  if (sprint.loading) {
    return (
      <div className="card">
        <LoadingState message="Loading sprint…" />
      </div>
    );
  }
  if (sprint.error) {
    return (
      <div className="card">
        <ErrorState error={sprint.error} onRetry={sprint.reload} />
      </div>
    );
  }

  const tasks = sprint.data?.tasks || [];

  return (
    <div className="space-y-6">
      {/* page heading */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink-900">
            Sprint: {sprint.data.name} — Risk Detail
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            {sprint.data.project_name} · {formatDate(sprint.data.start_date)} to {formatDate(sprint.data.end_date)} ·{' '}
            {sprint.data.planned_points} points committed
          </p>
        </div>
        <Link to={`/sprints/${id}/priorities`} className="btn-secondary">
          Task Prioritization
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* --- left: the gauge --- */}
        <section className="card lg:col-span-1">
          <div className="card-header">
            <h2 className="card-title">Predicted Risk</h2>
          </div>
          <div className="card-body flex min-h-[300px] items-center justify-center">
            {risk.loading && <LoadingState message="Predicting…" />}
            {risk.error && <ErrorState error={risk.error} onRetry={risk.reload} />}
            {risk.data && (
              <RiskGauge
                percent={risk.data.risk_percent}
                level={risk.data.risk_level}
                prediction={risk.data.prediction}
              />
            )}
          </div>
        </section>

        {/* --- right: the explanation, the core of the project --- */}
        <section className="card lg:col-span-2">
          <div className="card-header flex items-center justify-between">
            <h2 className="card-title">Why? — Top Risk Factors (SHAP)</h2>
            {risk.data && (
              <WhyButton
                title="How this prediction was made"
                explanation={
                  'The model is a gradient-boosted classifier trained on historical sprints. SHAP assigns each ' +
                  'input feature a contribution to this specific prediction: a positive value pushed the risk up, ' +
                  'a negative value pulled it down. The bars below are those contributions, largest first.'
                }
                factors={[]}
              />
            )}
          </div>

          <div className="card-body">
            {risk.loading && (
              <LoadingState
                message="Computing the explanation…"
                hint="SHAP values are calculated for every feature the model used."
              />
            )}
            {risk.error && <ErrorState error={risk.error} onRetry={risk.reload} />}

            {risk.data && (
              <>
                {/* plain-language summary — never a score on its own */}
                <p className="mb-5 rounded-md border border-ink-200 bg-ink-50 px-4 py-3 text-sm leading-relaxed text-ink-700">
                  {risk.data.explanation}
                </p>

                <FactorBars factors={risk.data.top_factors} positiveLabel="increases risk" />

                {/* the exact model inputs, for transparency */}
                <details className="mt-6 border-t border-ink-100 pt-4">
                  <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-ink-500 hover:text-ink-800">
                    Model inputs used for this prediction
                  </summary>
                  <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-3">
                    {Object.entries(risk.data.features_used || {}).map(([key, value]) => (
                      <div key={key} className="flex justify-between gap-2 text-xs">
                        <dt className="truncate text-ink-500">{key}</dt>
                        <dd className="font-mono text-ink-800">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              </>
            )}
          </div>
        </section>
      </div>

      {/* --- sprint tasks --- */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Sprint Tasks</h2>
        </div>
        {tasks.length === 0 ? (
          <EmptyState message="This sprint has no tasks yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Assignee</th>
                  <th>Points</th>
                  <th>Status</th>
                  <th>Priority</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => (
                  <tr key={task.task_id}>
                    <td className="font-medium text-ink-900">{task.title}</td>
                    <td>{task.assignee_name || <span className="text-ink-400">Unassigned</span>}</td>
                    <td>{task.story_points}</td>
                    <td>
                      <StatusBadge status={task.status} />
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <PriorityBadge priority={task.priority_level} />
                        {/* progressive disclosure: the reason, on demand */}
                        {task.priority_explanation && (
                          <WhyButton
                            title={task.title}
                            explanation={task.priority_explanation}
                            positiveLabel="supports this priority"
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-ink-100 px-5 py-3">
          <p className="text-xs text-ink-500">
            Priorities are filled in by the model on the{' '}
            <Link to={`/sprints/${id}/priorities`} className="underline hover:text-ink-800">
              Task Prioritization
            </Link>{' '}
            screen.
          </p>
        </div>
      </section>
    </div>
  );
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
