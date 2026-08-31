/**
 * Badges.jsx
 * ----------
 * Small labels for risk level, task status and priority. Colour is used only
 * to carry severity; everything else stays monochrome.
 */

const RISK_STYLES = {
  High: 'border-risk-high/25 bg-risk-high/5 text-risk-high',
  Medium: 'border-risk-medium/25 bg-risk-medium/5 text-risk-medium',
  Low: 'border-risk-low/25 bg-risk-low/5 text-risk-low',
};

export function RiskBadge({ level, children }) {
  return <span className={`badge ${RISK_STYLES[level] || 'border-ink-300 bg-ink-50 text-ink-600'}`}>{children || level}</span>;
}

const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
  blocked: 'Blocked',
};

const STATUS_STYLES = {
  todo: 'border-ink-300 bg-ink-50 text-ink-600',
  in_progress: 'border-ink-400 bg-ink-100 text-ink-800',
  done: 'border-risk-low/25 bg-risk-low/5 text-risk-low',
  blocked: 'border-risk-high/25 bg-risk-high/5 text-risk-high',
};

export function StatusBadge({ status }) {
  return <span className={`badge ${STATUS_STYLES[status] || STATUS_STYLES.todo}`}>{STATUS_LABELS[status] || status}</span>;
}

/** Task priority produced by the AI model (Low / Medium / High). */
export function PriorityBadge({ priority }) {
  if (!priority) return <span className="text-xs text-ink-400">Not scored</span>;
  return <RiskBadge level={priority} />;
}
