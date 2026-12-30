/** The exam screen has its own full-screen layout, so a centred message fits better than a page skeleton. */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="grid min-h-svh place-items-center px-4 text-center">
      <div className="flex flex-col items-center gap-3">
        <span
          aria-hidden
          className="ace-skeleton inline-block size-10 rounded-full border-4 border-sunk border-t-brand-700"
        />
        <p className="text-sm font-semibold text-ink-2">Opening your test…</p>
      </div>
    </div>
  );
}
