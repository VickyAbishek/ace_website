/** A row of headline numbers (PLAN §8.7 tiles). */
export interface Tile {
  label: string;
  value: string;
  /** Small text after the value, e.g. "/ 200". */
  suffix?: string;
}

export function Tiles({ tiles }: { tiles: Tile[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-md bg-mist p-3">
          <dt className="text-xs font-semibold text-ink-2">{t.label}</dt>
          <dd className="font-display text-2xl font-extrabold tabular-nums">
            {t.value}
            {t.suffix ? <span className="text-sm font-semibold text-ink-3"> {t.suffix}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}
