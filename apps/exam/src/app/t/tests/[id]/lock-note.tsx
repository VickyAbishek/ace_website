/** What publishing locks and what stays changeable (PLAN §8.5 lock banner, mockup "lockbar"). */
export function LockNote({ published = false }: { published?: boolean }) {
  return (
    <div
      role={published ? 'status' : undefined}
      className="flex items-start gap-3 rounded-[8px] border border-ink/15 bg-sunk px-4 py-3 text-sm text-ink-2"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="mt-0.5 size-4 shrink-0 fill-none stroke-current stroke-2"
      >
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
      <p>
        <b>{published ? 'Published: questions and marks are locked.' : 'After publishing,'}</b>{' '}
        {published ? 'You can still' : 'questions and marks are locked. You can still'} extend the closing
        time, add batches or students, give one student extra time or attempts, edit the title and
        instructions, and change how papers are marked until someone starts. To change anything else,
        duplicate the test.
      </p>
    </div>
  );
}
