/**
 * FactorBars.jsx
 * --------------
 * The explainability showcase: each SHAP factor is drawn as a horizontal bar
 * whose length is the size of that factor's contribution, with the plain
 * language label beside it (wf_risk.png, "Why? — Top Risk Factors").
 *
 * A SHAP value can be positive (pushed the prediction up) or negative (pushed
 * it down), so the direction is shown as well as the magnitude — a bar on its
 * own would hide half of the explanation.
 */

export default function FactorBars({ factors = [], positiveLabel = 'increases risk', valueLabel = 'value' }) {
  if (!factors.length) {
    return <p className="py-6 text-center text-sm text-ink-500">No contributing factors were returned for this prediction.</p>;
  }

  // Bars are scaled against the strongest factor, so the longest bar fills the row.
  const maxImpact = Math.max(...factors.map((f) => Math.abs(f.impact))) || 1;

  return (
    <ul className="space-y-4">
      {factors.map((factor) => {
        const magnitude = Math.abs(factor.impact);
        const width = Math.max(4, (magnitude / maxImpact) * 100);
        const increases = factor.impact > 0;

        return (
          <li key={factor.feature}>
            <div className="flex items-center gap-4">
              <div className="w-[42%] shrink-0">
                <p className="text-sm font-medium capitalize text-ink-800">{factor.label}</p>
                <p className="text-xs text-ink-500">
                  {valueLabel}: {formatValue(factor.value)}
                </p>
              </div>

              <div className="flex flex-1 items-center gap-3">
                <div className="h-6 flex-1 overflow-hidden rounded bg-ink-100">
                  <div
                    className={`h-full rounded ${increases ? 'bg-ink-700' : 'bg-ink-300'}`}
                    style={{ width: `${width}%` }}
                    title={`SHAP impact ${factor.impact}`}
                  />
                </div>
                <span className="w-16 shrink-0 text-right font-mono text-xs text-ink-500">
                  {factor.impact > 0 ? '+' : ''}
                  {factor.impact.toFixed(3)}
                </span>
              </div>
            </div>

            {/* The direction in words — never a number on its own. */}
            <p className="mt-1 text-xs text-ink-500">
              {increases ? `▲ ${positiveLabel}` : `▼ ${factor.direction || 'reduces risk'}`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** Model inputs are floats; whole numbers read better without decimals. */
function formatValue(value) {
  if (value === null || value === undefined) return '—';
  return Number.isInteger(value) ? value : Number(value).toFixed(2);
}
