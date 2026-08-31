/**
 * RiskGauge.jsx
 * -------------
 * The circular gauge on the Sprint Risk Detail screen: a ring filled in
 * proportion to the predicted risk, with the verdict ("At-Risk" / "On-Track")
 * and the percentage in the middle — as drawn in wf_risk.png.
 */

const LEVEL_COLOR = {
  High: '#b42318',
  Medium: '#b54708',
  Low: '#186c47',
};

export default function RiskGauge({ percent = 0, level = 'Low', prediction = 'on-track', size = 190 }) {
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  // The visible arc is the share of the circle equal to the risk percentage.
  const filled = (Math.min(100, Math.max(0, percent)) / 100) * circumference;
  const color = LEVEL_COLOR[level] || LEVEL_COLOR.Low;

  return (
    <div className="flex flex-col items-center">
      <svg
        width={size}
        height={size}
        role="img"
        aria-label={`Predicted risk ${percent} percent, ${level} risk, ${prediction}`}
      >
        {/* track */}
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e6e8eb" strokeWidth={stroke} />
        {/* filled arc, starting at 12 o'clock */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference - filled}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text
          x="50%"
          y="46%"
          textAnchor="middle"
          className="fill-ink-800 text-[15px] font-semibold"
          style={{ fontSize: 15, fontWeight: 600 }}
        >
          {prediction === 'at-risk' ? 'At-Risk' : 'On-Track'}
        </text>
        <text
          x="50%"
          y="64%"
          textAnchor="middle"
          style={{ fontSize: 30, fontWeight: 700, fill: color }}
        >
          {percent}%
        </text>
      </svg>
      <p className="mt-3 text-xs text-ink-500">
        {level} risk of missing the sprint commitment
      </p>
    </div>
  );
}
