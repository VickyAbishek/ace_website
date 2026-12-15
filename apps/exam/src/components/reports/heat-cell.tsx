/**
 * One heatmap cell: accuracy as one hue, light (low) to dark (high), always with the number printed, so colour
 * is never the only signal. Five fixed steps mixed from the info token, capped at 52% so ink text keeps
 * ≥ 4.5:1 contrast on every step (ink on a 55% mix is 5.0:1; white needs ~85%).
 */
const STEPS = [8, 18, 29, 40, 52] as const;

export function heatStep(accuracy: number): number {
  return Math.min(STEPS.length - 1, Math.max(0, Math.floor(accuracy / 20)));
}

export function HeatCell({ accuracy, answered }: { accuracy: number | null; answered?: number }) {
  if (accuracy === null) {
    return <td className="text-center text-ink-4">–</td>;
  }
  const step = heatStep(accuracy);
  return (
    <td
      className={`text-center tabular-nums text-ink ${step >= 3 ? 'font-semibold' : ''}`}
      style={{ background: `color-mix(in oklab, var(--color-info) ${STEPS[step]}%, var(--color-surface))` }}
      title={answered === undefined ? `${accuracy}%` : `${accuracy}% of ${answered} answered`}
    >
      {Math.round(accuracy)}%
    </td>
  );
}
