'use client';

import { buttonClass } from '@/components/ui/styles';
import { formatClock, timerTone } from '@/lib/attempt/timer';
import type { SaveState } from './use-attempt';

const TONE = {
  normal: 'bg-sunk text-ink',
  amber: 'bg-warn-50 text-warn',
  red: 'bg-bad text-white',
} as const;

/** The pill's words (mockup): "All answers saved", "Saving…", "Offline · 3 answers waiting". */
export function saveLabel(state: SaveState, waiting: number, online: boolean): string {
  const n = waiting === 1 ? '1 answer' : `${waiting} answers`;
  if (!online) return waiting ? `Offline · ${n} waiting` : 'Offline';
  if (state === 'failed') return waiting ? `Not saved · ${n} waiting` : 'Not saved';
  if (waiting > 0 || state === 'saving') return 'Saving…';
  return 'All answers saved';
}

interface Props {
  title: string;
  remaining: number | null;
  saveState: SaveState;
  waiting: number;
  online: boolean;
  onSubmit: () => void;
}

export function ExamHeader({ title, remaining, saveState, waiting, online, onSubmit }: Props) {
  const tone = timerTone(remaining);
  const label = saveLabel(saveState, waiting, online);
  const pillTone =
    !online || saveState === 'failed'
      ? 'bg-warn-50 text-warn'
      : waiting
        ? 'bg-info-50 text-info'
        : 'bg-ok-50 text-ok';
  return (
    <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-3 py-2 md:px-5">
      <p className="min-w-0 flex-1 truncate font-semibold">{title}</p>
      <span
        role="status"
        aria-live="polite"
        className={`rounded-full px-3 py-1 text-xs font-semibold ${pillTone}`}
      >
        {label}
      </span>
      {remaining !== null ? (
        <span
          role="timer"
          aria-label={`Time left ${formatClock(remaining)}`}
          className={`rounded-md px-3 py-1 font-display text-xl font-extrabold tabular-nums ${TONE[tone]}`}
        >
          {formatClock(remaining)}
        </span>
      ) : null}
      <button type="button" className={buttonClass('primary')} onClick={onSubmit}>
        Submit
      </button>
    </header>
  );
}
