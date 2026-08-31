/**
 * DeveloperView.jsx — the Developer's screen.
 *
 * Deliberately simpler than the manager screens: only the tasks assigned to
 * this developer, each with its AI priority and the reason for it, a control
 * to move the task along, and their own workload.
 */
import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { aiApi, dataApi } from '../services/api';
import { LoadingState, ErrorState, EmptyState, Spinner } from '../components/States';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { WhyButton } from '../components/Explanation';
import { useAuth } from '../context/AuthContext';

const STATUS_OPTIONS = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
  { value: 'blocked', label: 'Blocked' },
];

export default function DeveloperView() {
  const { user } = useAuth();
  const tasks = useApi(() => dataApi.myTasks(), []);
  const workload = useApi(() => aiApi.myWorkload(), []);

  // Priority explanations are fetched per task on demand, so opening the page
  // does not fire one model call per row.
  const [explanations, setExplanations] = useState({});
  const [loadingTask, setLoadingTask] = useState(null);
  const [savingTask, setSavingTask] = useState(null);
  const [error, setError] = useState('');

  const explain = async (taskId) => {
    if (explanations[taskId]) return;
    setLoadingTask(taskId);
    setError('');
    try {
      const result = await aiApi.taskPriority(taskId);
      setExplanations((prev) => ({ ...prev, [taskId]: result }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingTask(null);
    }
  };

  const changeStatus = async (task, status) => {
    setSavingTask(task.task_id);
    setError('');
    try {
      await dataApi.updateTask(task.task_id, { status });
      await tasks.reload();
      await workload.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingTask(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-ink-900">My Work</h1>
        <p className="mt-1 text-sm text-ink-500">{user?.name} · your assigned tasks and current load</p>
      </div>

      {error && (
        <p className="rounded-md border border-risk-high/25 bg-risk-high/5 px-4 py-2.5 text-sm text-risk-high">{error}</p>
      )}

      {/* --- my workload --- */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">My Workload</h2>
        </div>
        <div className="card-body">
          {workload.loading && <LoadingState message="Calculating your load…" />}
          {workload.error && <ErrorState error={workload.error} onRetry={workload.reload} />}
          {workload.data && (
            <>
              <div className="flex items-center gap-4">
                <div className="h-7 flex-1 overflow-hidden rounded bg-ink-100">
                  <div
                    className={`h-full rounded ${
                      workload.data.level === 'Overloaded' ? 'bg-risk-high' : 'bg-ink-700'
                    }`}
                    style={{ width: `${Math.min(100, (workload.data.utilisation || 0) * 100)}%` }}
                  />
                </div>
                <span className="w-14 text-right text-sm font-semibold text-ink-900">
                  {Math.round((workload.data.utilisation || 0) * 100)}%
                </span>
                <span className="w-28 text-right text-sm text-ink-600">{workload.data.level}</span>
              </div>
              <p className="mt-3 rounded-md border border-ink-200 bg-ink-50 px-3.5 py-2.5 text-sm text-ink-700">
                {workload.data.explanation}
              </p>
            </>
          )}
        </div>
      </section>

      {/* --- my tasks --- */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">My Tasks</h2>
        </div>

        {tasks.loading && <LoadingState message="Loading your tasks…" />}
        {tasks.error && <ErrorState error={tasks.error} onRetry={tasks.reload} />}
        {tasks.data?.length === 0 && <EmptyState message="You have no tasks assigned right now." />}

        {tasks.data?.length > 0 && (
          <ul className="divide-y divide-ink-100">
            {tasks.data.map((task) => {
              const explanation = explanations[task.task_id];
              const priority = explanation?.priority || task.priority_level;
              const reason = explanation?.explanation || task.priority_explanation;

              return (
                <li key={task.task_id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-ink-900">{task.title}</p>
                      <p className="mt-0.5 text-xs text-ink-500">
                        {task.sprint_name || 'Backlog'} · {task.type} · {task.story_points} points
                      </p>
                      {task.description && <p className="mt-2 text-sm text-ink-600">{task.description}</p>}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <PriorityBadge priority={priority} />
                        {reason ? (
                          <WhyButton
                            title={`${task.title} — ${priority} priority`}
                            explanation={reason}
                            factors={explanation?.top_factors}
                            positiveLabel={`supports ${priority} priority`}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => explain(task.task_id)}
                            disabled={loadingTask === task.task_id}
                            className="btn-secondary px-2 py-1 text-xs"
                          >
                            {loadingTask === task.task_id ? <Spinner className="h-3.5 w-3.5" /> : 'Why?'}
                          </button>
                        )}
                      </div>

                      <StatusBadge status={task.status} />

                      {/* status update control */}
                      <select
                        className="input w-36"
                        value={task.status}
                        disabled={savingTask === task.task_id}
                        onChange={(e) => changeStatus(task, e.target.value)}
                        aria-label={`Update status of ${task.title}`}
                      >
                        {STATUS_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* the explanation stays visible once it has been fetched */}
                  {reason && (
                    <p className="mt-3 rounded-md border border-ink-200 bg-ink-50 px-3.5 py-2.5 text-sm leading-relaxed text-ink-700">
                      <span className="font-semibold">Why this priority: </span>
                      {reason}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
