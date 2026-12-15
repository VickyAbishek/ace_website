/**
 * Score distribution in 10% buckets (PLAN §8.7). One series, so one colour and no legend; the counts are printed
 * above the bars and repeated in a screen-reader table.
 */
export interface Bucket {
  from_pct: number;
  to_pct: number;
  count: number;
}

export function Histogram({ buckets }: { buckets: Bucket[] }) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <figure className="m-0">
      <div aria-hidden="true" className="flex h-40 items-end gap-0.5 border-b border-line px-1">
        {buckets.map((b) => (
          <div
            key={b.from_pct}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            title={`${b.from_pct}–${b.to_pct}%: ${b.count}`}
          >
            {b.count > 0 ? (
              <span className="text-xs font-semibold tabular-nums text-ink-2">{b.count}</span>
            ) : null}
            <div
              className="w-full max-w-10 rounded-t-[4px] bg-ink"
              style={{ height: `${(b.count / max) * 100}%`, minHeight: b.count > 0 ? 2 : 0 }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="flex gap-0.5 px-1 pt-1 text-[11px] text-ink-3 tabular-nums">
        {buckets.map((b) => (
          <span key={b.from_pct} className="flex-1 text-center">
            {b.from_pct}
          </span>
        ))}
      </div>
      <figcaption className="pt-1 text-xs text-ink-3">
        Students by percentage scored (bucket start, %)
      </figcaption>
      <table className="sr-only">
        <caption>Students by percentage scored</caption>
        <thead>
          <tr>
            <th scope="col">Percentage</th>
            <th scope="col">Students</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.from_pct}>
              <td>
                {b.from_pct} to {b.to_pct}%
              </td>
              <td>{b.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
