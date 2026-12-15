/**
 * A student's percentage across tests, oldest first (PLAN §8.7 "score trend"). One series: a 2px line, 8px
 * markers, the latest value labelled; the tests table beside it is the table view.
 */
export interface TrendPoint {
  label: string;
  pct: number;
}

const W = 560;
const H = 140;
const PAD = { top: 16, right: 48, bottom: 20, left: 44 };

export function TrendLine({ points }: { points: TrendPoint[] }) {
  if (points.length < 2) return null;
  const lo = Math.min(0, ...points.map((p) => p.pct));
  const hi = 100;
  const x = (i: number) => PAD.left + (i * (W - PAD.left - PAD.right)) / (points.length - 1);
  const y = (v: number) => PAD.top + ((hi - v) * (H - PAD.top - PAD.bottom)) / (hi - lo);
  const last = points[points.length - 1]!;
  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full max-w-[560px]"
        role="img"
        aria-label={`Percentage across ${points.length} tests, latest ${last.pct}%`}
      >
        {[0, 50, 100].map((g) => (
          <g key={g}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(g)}
              y2={y(g)}
              className="stroke-line-2"
              strokeWidth={1}
            />
            <text x={PAD.left - 6} y={y(g) + 4} textAnchor="end" className="fill-ink-3 text-[11px]">
              {g}%
            </text>
          </g>
        ))}
        <polyline
          points={points.map((p, i) => `${x(i)},${y(p.pct)}`).join(' ')}
          fill="none"
          className="stroke-ink"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.pct)} r={4} className="fill-ink stroke-surface" strokeWidth={2}>
            <title>{`${p.label}: ${p.pct}%`}</title>
          </circle>
        ))}
        <text x={x(points.length - 1) + 8} y={y(last.pct) + 4} className="fill-ink text-[12px] font-semibold">
          {last.pct}%
        </text>
      </svg>
    </figure>
  );
}
