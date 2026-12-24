export function Sparkline({
  values,
  width = 120,
  height = 36,
  positive,
  className = "",
}: {
  values: number[];
  width?: number;
  height?: number;
  positive?: boolean;
  className?: string;
}) {
  if (!values || values.length < 2) {
    return (
      <svg viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden="true">
        <line
          x1="0"
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="var(--border-strong)"
          strokeDasharray="3 3"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 3;
  const stepX = (width - pad * 2) / (values.length - 1);

  const pts = values.map((v, i) => {
    const x = pad + i * stepX;
    const y = height - pad - ((v - min) / span) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const isUp = positive ?? values[values.length - 1] >= values[0];
  const stroke = isUp ? "var(--teal)" : "var(--crimson)";
  const lastX = pad + (values.length - 1) * stepX;
  const lastY = height - pad - ((values[values.length - 1] - min) / span) * (height - pad * 2);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} preserveAspectRatio="none" aria-hidden="true">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts.join(" ")}
      />
      <circle cx={lastX} cy={lastY} r="2.4" fill={stroke} />
    </svg>
  );
}
