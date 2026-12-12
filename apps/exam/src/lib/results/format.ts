import type { Tone } from '@/components/ui/styles';

/**
 * How results read on screen. Pure display: every number here was computed by the database
 * (private.evaluate_attempts); nothing in the client grades anything (SEC-18).
 */

/** 5.500 → "5.5", −0.250 → "−0.25", 4 → "4". Uses a real minus sign. */
export function formatScore(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '–';
  const n = Number(value);
  if (!Number.isFinite(n)) return '–';
  const text = String(Math.round(Math.abs(n) * 1000) / 1000);
  return n < 0 && text !== '0' ? `−${text}` : text;
}

/** Marks for one question, signed: "+2", "−0.5", "0". */
export function formatMarksAwarded(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '–';
  const n = Number(value);
  return n > 0 ? `+${formatScore(n)}` : formatScore(n);
}

/** 42_000 → "42 s"; 95_000 → "1 min 35 s"; 3_600_000 → "60 min". */
export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return '–';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest === 0 || m >= 10 ? `${m} min` : `${m} min ${rest} s`;
}

/** 1 → "1st", 2 → "2nd", 11 → "11th", 23 → "23rd". */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

export type Outcome = 'correct' | 'wrong' | 'blank' | 'not_known' | 'dropped' | 'bonus';

export const OUTCOME: Record<Outcome, { label: string; tone: Tone }> = {
  correct: { label: 'Correct', tone: 'ok' },
  wrong: { label: 'Wrong', tone: 'bad' },
  blank: { label: 'Not answered', tone: 'neutral' },
  not_known: { label: 'Answer not known', tone: 'neutral' },
  dropped: { label: 'Dropped: not counted', tone: 'neutral' },
  bonus: { label: 'Bonus: full marks', tone: 'info' },
};

/** One reviewed question's outcome, from the stored grade and the item's status. */
export function outcomeOf(item: {
  status: 'active' | 'dropped' | 'bonus';
  is_correct: boolean | null;
  answer: { not_known: boolean };
}): Outcome {
  if (item.status === 'dropped') return 'dropped';
  if (item.status === 'bonus') return 'bonus';
  if (item.answer.not_known) return 'not_known';
  if (item.is_correct === null) return 'blank';
  return item.is_correct ? 'correct' : 'wrong';
}
