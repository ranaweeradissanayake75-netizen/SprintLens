/**
 * Dashboard.jsx — screen B (wf_dashboard.png)
 *
 * Three KPI cards across the top, a "Sprint Risk Overview" bar chart in the
 * main area and an "At-Risk Sprints" list down the right. Every number comes
 * from GET /api/dashboard, which runs the real model over every active sprint.
 */
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { useApi } from '../hooks/useApi';
import { aiApi } from '../services/api';
import { LoadingState, ErrorState, EmptyState } from '../components/States';
import { RiskBadge } from '../components/Badges';

const BAR_COLOR = { High: '#b42318', Medium: '#b54708', Low: '#186c47' };

export default function Dashboard() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi(() => aiApi.dashboard(), []);

  if (loading) {
    return (
      <div className="card">
        <LoadingState
          message="Running the risk model over every active sprint…"
          hint="The AI service computes a SHAP explanation for each prediction, which takes a moment."
        />
      </div>
    );
  }
  if (error) {
    return (
      <div className="card">
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  }

  const { kpis, sprints = [], at_risk_sprints: atRisk = [], failures = [] } = data;

  const chartData = sprints.map((s) => ({
    name: s.name,
    risk: s.risk_percent,
    level: s.risk_level,
    sprint_id: s.sprint_id,
  }));

  return (
    <div className="space-y-6">
      {/* --- three KPI cards --- */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <KpiCard label="Active Sprints" value={kpis.active_sprints} />
        <KpiCard label="At-Risk Sprints" value={kpis.at_risk_sprints} emphasis={kpis.at_risk_sprints > 0} />
        <KpiCard label="Avg Risk" value={`${kpis.avg_risk_percent}%`} />
      </div>

      {failures.length > 0 && (
        <p className="rounded-md border border-risk-medium/25 bg-risk-medium/5 px-4 py-2.5 text-sm text-risk-medium">
          {failures.length} sprint(s) could not be scored: {failures.map((f) => `${f.name} — ${f.error}`).join('; ')}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* --- risk chart --- */}
        <section className="card lg:col-span-2">
          <div className="card-header flex items-center justify-between">
            <h2 className="card-title">Sprint Risk Overview</h2>
            <button type="button" onClick={reload} className="text-xs text-ink-500 hover:text-ink-800">
              Refresh
            </button>
          </div>
          <div className="card-body">
            {chartData.length === 0 ? (
              <EmptyState message="No active or planned sprints to score yet." />
            ) : (
              <>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e6e8eb" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#585f6a' }} tickLine={false} axisLine={{ stroke: '#d3d7dc' }} />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 12, fill: '#585f6a' }}
                      tickLine={false}
                      axisLine={false}
                      unit="%"
                    />
                    <Tooltip
                      cursor={{ fill: '#f1f3f5' }}
                      contentStyle={{ fontSize: 12, borderRadius: 6, border: '1px solid #e6e8eb' }}
                      formatter={(value, _n, entry) => [`${value}% — ${entry.payload.level} risk`, 'Predicted risk']}
                    />
                    <Bar
                      dataKey="risk"
                      radius={[3, 3, 0, 0]}
                      maxBarSize={64}
                      onClick={(bar) => navigate(`/sprints/${bar.sprint_id}`)}
                      className="cursor-pointer"
                    >
                      {chartData.map((entry) => (
                        <Cell key={entry.sprint_id} fill={BAR_COLOR[entry.level] || '#7b838f'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <p className="mt-2 text-xs text-ink-500">
                  Each bar is the model's predicted probability that the sprint misses its commitment. Select a bar
                  to see why.
                </p>
              </>
            )}
          </div>
        </section>

        {/* --- at-risk list --- */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">At-Risk Sprints</h2>
          </div>
          <div className="card-body space-y-3">
            {atRisk.length === 0 ? (
              <EmptyState message="No sprint is currently predicted to be at risk." />
            ) : (
              atRisk.map((sprint) => (
                <button
                  key={sprint.sprint_id}
                  type="button"
                  onClick={() => navigate(`/sprints/${sprint.sprint_id}`)}
                  className="w-full rounded-md border border-ink-200 p-3.5 text-left transition-colors hover:border-ink-400 hover:bg-ink-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-900">{sprint.name}</p>
                      <p className="truncate text-xs text-ink-500">{sprint.project_name}</p>
                    </div>
                    <RiskBadge level={sprint.risk_level}>{sprint.risk_percent}%</RiskBadge>
                  </div>
                  {/* The explanation always travels with the number. */}
                  <p className="mt-2 text-xs leading-relaxed text-ink-600">{sprint.explanation}</p>
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function KpiCard({ label, value, emphasis = false }) {
  return (
    <div className="card px-5 py-4">
      <p className="text-sm text-ink-500">{label}</p>
      <p className={`mt-2 text-3xl font-bold tracking-tight ${emphasis ? 'text-risk-high' : 'text-ink-900'}`}>{value}</p>
    </div>
  );
}
