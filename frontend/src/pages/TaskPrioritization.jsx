/**
 * TaskPrioritization.jsx — screen D (wf_priority.png)
 *
 * A ranked table: Rank, Task, Priority Score (drawn as a small bar), Suggested
 * Developer, and an [i] control that opens the explanation for that row. The
 * explanation is deliberately behind the [i] so the table itself stays clean —
 * progressive disclosure.
 */
import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { aiApi } from '../services/api';
import { LoadingState, ErrorState, EmptyState, Spinner } from '../components/States';
import { PriorityBadge } from '../components/Badges';
import { WhyButton } from '../components/Explanation';
import HelpPopover from '../components/HelpPopover';
import { ASSIGNMENT_HELP } from '../components/helpContent';

export default function TaskPrioritization() {
  const { id } = useParams();
  const priorities = useApi(() => aiApi.priorities(id), [id]);
  const suggestions = useApi(() => aiApi.assignments(id, true), [id]);

  // Tasks the manager has approved in this session, so the row can update
  // without re-running the whole model.
  const [approved, setApproved] = useState({});
  const [approving, setApproving] = useState(null);
  const [approveError, setApproveError] = useState('');

  const approve = async (suggestion) => {
    setApproving(suggestion.task_id);
    setApproveError('');
    try {
      await aiApi.approveAssignment({
        task_id: suggestion.task_id,
        user_id: suggestion.suggested_developer_id,
        match_score: suggestion.match_score,
        explanation: suggestion.explanation,
      });
      setApproved((prev) => ({ ...prev, [suggestion.task_id]: suggestion.suggested_developer }));
    } catch (err) {
      setApproveError(err.message);
    } finally {
      setApproving(null);
    }
  };

  if (priorities.loading) {
    return (
      <div className="card">
        <LoadingState message="Ranking tasks…" hint="Each task is scored by the priority model with its own explanation." />
      </div>
    );
  }
  if (priorities.error) {
    return (
      <div className="card">
        <ErrorState error={priorities.error} onRetry={priorities.reload} />
      </div>
    );
  }

  const ranked = priorities.data?.ranked_tasks || [];
  // Assignment suggestions are keyed by task so they can be shown on the row.
  const suggestionByTask = new Map((suggestions.data?.suggestions || []).map((s) => [s.task_id, s]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink-900">
            Task Prioritization — {priorities.data?.sprint_name}
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            Ranked by the model's predicted priority. Open the [i] on any row to see why it was ranked there.
          </p>
        </div>
        <Link to={`/sprints/${id}`} className="btn-secondary">
          Back to Risk Detail
        </Link>
      </div>

      {approveError && (
        <p className="rounded-md border border-risk-high/25 bg-risk-high/5 px-4 py-2.5 text-sm text-risk-high">
          {approveError}
        </p>
      )}

      <section className="card">
        {ranked.length === 0 ? (
          <EmptyState message="This sprint has no tasks to prioritise." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-16">Rank</th>
                  <th>Task</th>
                  <th className="w-56">Priority Score</th>
                  <th className="w-64">
                    <span className="flex items-center gap-1.5">
                      Suggested Developer
                      <HelpPopover title="How the developer is chosen" ariaLabel="How the developer is chosen">
                        {ASSIGNMENT_HELP}
                      </HelpPopover>
                    </span>
                  </th>
                  <th className="w-16 text-center">Why</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((task) => {
                  const suggestion = suggestionByTask.get(task.task_id);
                  const assignedName = approved[task.task_id] || task.assignee_name;

                  return (
                    <tr key={task.task_id}>
                      <td className="font-semibold text-ink-900">{task.rank}</td>

                      <td>
                        <p className="font-medium text-ink-900">{task.title}</p>
                        <p className="text-xs text-ink-500">
                          {task.type} · {task.story_points} points
                        </p>
                      </td>

                      {/* score as a small bar, as drawn on the wireframe */}
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="h-4 w-24 overflow-hidden rounded bg-ink-100">
                            <div
                              className="h-full bg-ink-700"
                              style={{ width: `${Math.round((task.confidence || 0) * 100)}%` }}
                              title={`${Math.round((task.confidence || 0) * 100)}% confidence`}
                            />
                          </div>
                          <PriorityBadge priority={task.priority} />
                          <span className="text-xs text-ink-500">{Math.round((task.confidence || 0) * 100)}%</span>
                        </div>
                      </td>

                      <td>
                        {assignedName ? (
                          <div>
                            <p className="text-sm text-ink-800">{assignedName}</p>
                            {approved[task.task_id] && <p className="text-xs text-risk-low">Assignment approved</p>}
                          </div>
                        ) : suggestions.loading ? (
                          <span className="flex items-center gap-2 text-xs text-ink-500">
                            <Spinner className="h-3.5 w-3.5" /> finding a match…
                          </span>
                        ) : suggestion ? (
                          <div className="flex items-center gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm text-ink-800">{suggestion.suggested_developer}</p>
                              <p className="text-xs text-ink-500">match {Math.round(suggestion.match_score * 100)}%</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => approve(suggestion)}
                              disabled={approving === task.task_id}
                              className="btn-secondary px-2 py-1 text-xs"
                            >
                              {approving === task.task_id ? 'Saving…' : 'Approve'}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-ink-400">No suggestion</span>
                        )}
                      </td>

                      <td className="text-center">
                        <div className="flex justify-center">
                          <WhyButton
                            title={`${task.title} — ${task.priority} priority`}
                            explanation={
                              suggestion
                                ? `${task.explanation}\n\nSuggested developer: ${suggestion.explanation}`
                                : task.explanation
                            }
                            factors={task.top_factors}
                            positiveLabel={`supports ${task.priority} priority`}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {suggestions.error && (
          <p className="border-t border-ink-100 px-5 py-3 text-xs text-risk-medium">
            Assignment suggestions unavailable: {suggestions.error}
          </p>
        )}
      </section>
    </div>
  );
}
