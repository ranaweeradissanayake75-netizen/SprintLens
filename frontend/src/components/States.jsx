/**
 * States.jsx
 * ----------
 * Loading / error / empty placeholders. The AI service takes a moment to
 * return a SHAP explanation, so every screen shows one of these rather than
 * an empty panel.
 */

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin text-ink-400 ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
      <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
    </svg>
  );
}

export function LoadingState({ message = 'Loading…', hint }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
      <Spinner className="h-6 w-6" />
      <p className="text-sm text-ink-600">{message}</p>
      {hint && <p className="max-w-sm text-xs text-ink-400">{hint}</p>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <div className="flex h-9 w-9 items-center justify-center rounded-full border border-risk-high/30 bg-risk-high/5 text-risk-high">
        !
      </div>
      <p className="max-w-md text-sm font-medium text-ink-800">Could not load this</p>
      <p className="max-w-md text-sm text-ink-500">{error}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary mt-1">
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ message, hint }) {
  return (
    <div className="py-12 text-center">
      <p className="text-sm text-ink-600">{message}</p>
      {hint && <p className="mt-1 text-xs text-ink-400">{hint}</p>}
    </div>
  );
}
