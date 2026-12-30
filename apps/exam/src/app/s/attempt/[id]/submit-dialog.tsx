'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { buttonClass } from '@/components/ui/styles';
import type { Summary } from '@/lib/attempt/answers';
import { formatClock } from '@/lib/attempt/timer';

interface Props {
  open: boolean;
  onClose: () => void;
  summary: Summary;
  blanks: number;
  blankPenalty: number;
  waiting: number;
  online: boolean;
  remaining: number | null;
  onSubmit: () => Promise<string | null>;
}

/** "Submit test?" with the counts; Submit waits until every answer has reached the server (mockup s-exam-m). */
export function SubmitDialog(p: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (p.open && !el.open) el.showModal();
    if (!p.open && el.open) el.close();
  }, [p.open]);

  const blocked = p.waiting > 0 || !p.online;
  const rows: [string, number][] = [
    ['Answered', p.summary.answered],
    ['Answered and marked', p.summary.answered_marked],
    ['Marked, no answer', p.summary.marked],
    ['Not answered', p.summary.not_answered],
    ['Not visited', p.summary.not_visited],
  ];

  async function submit() {
    setBusy(true);
    setError(null);
    const e = await p.onSubmit();
    if (e) {
      setError(e);
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={p.onClose}
      className="m-auto w-[min(440px,calc(100vw-24px))] rounded-lg border border-ink bg-surface p-0 text-ink shadow-[0_12px_32px_rgba(15,30,61,.18)] backdrop:bg-ink/40"
    >
      {p.open ? (
        <div className="flex flex-col gap-4 p-5">
          <h2 id={titleId} className="font-serif text-xl font-bold">
            Submit test?
          </h2>
          {p.waiting > 0 ? (
            <Alert tone="warn" live>
              {p.waiting === 1 ? '1 answer is' : `${p.waiting} answers are`} still saving.{' '}
              {p.online
                ? 'Stay on this page; Submit unlocks when they reach us.'
                : "You're offline: they send when you're back."}
            </Alert>
          ) : !p.online ? (
            <Alert tone="warn" live>
              You&apos;re offline. Submit when the connection is back.
            </Alert>
          ) : null}
          <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 text-sm">
            {rows.map(([label, n]) => (
              <div key={label} className="contents">
                <dt className="text-ink-2">{label}</dt>
                <dd className="text-right font-semibold tabular-nums">{n}</dd>
              </div>
            ))}
          </dl>
          {p.blankPenalty > 0 && p.blanks > 0 ? (
            <Alert tone="warn">
              {p.blanks === 1 ? '1 question is' : `${p.blanks} questions are`} blank and each costs −
              {Number(p.blankPenalty)}. Choose E, &ldquo;Answer not known&rdquo;, to score 0 instead.
            </Alert>
          ) : null}
          <p className="text-sm text-ink-3">
            You can&apos;t change answers after submitting.
            {p.remaining !== null ? (
              <>
                {' '}
                Time left: <span className="font-semibold tabular-nums">{formatClock(p.remaining)}</span>.
              </>
            ) : null}
          </p>
          {error ? (
            <Alert tone="err" live>
              {error}
            </Alert>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={buttonClass('default')} onClick={p.onClose} disabled={busy}>
              Back to test
            </button>
            <button
              type="button"
              className={buttonClass('primary')}
              onClick={submit}
              disabled={busy || blocked}
              aria-busy={busy}
            >
              {busy ? 'Submitting…' : 'Submit now'}
            </button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
