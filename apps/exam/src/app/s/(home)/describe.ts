import type { StudentTest } from '@/lib/attempt/queries';
import { formatDateTime } from '@/lib/format';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "Opens 16 Dec 2026, 10:00 am" / "Closes …" / "Entry closes …", in IST. */
export function describeWindow(
  t: Pick<StudentTest, 'state' | 'opens_at' | 'closes_at' | 'late_entry_until'>,
  now: string,
): string {
  if (t.state === 'upcoming') return `Opens ${formatDateTime(t.opens_at)}`;
  if (t.late_entry_until && Date.parse(t.late_entry_until) > Date.parse(now) && t.state === 'open')
    return `Entry closes ${formatDateTime(t.late_entry_until)}`;
  if (t.closes_at) return `Closes ${formatDateTime(t.closes_at)}`;
  return 'Open any time';
}

/** "25 questions in 60 minutes. Blank answers lose 0.5. 2 attempts left." */
export function describeRules(
  t: Pick<
    StudentTest,
    | 'questions'
    | 'duration_minutes'
    | 'extra_minutes'
    | 'answer_not_known_option'
    | 'blank_penalty'
    | 'attempts_allowed'
    | 'attempts_used'
  >,
): string {
  const parts = [
    t.duration_minutes
      ? `${plural(t.questions, 'question')} in ${t.duration_minutes + t.extra_minutes} minutes.`
      : `${plural(t.questions, 'question')}, untimed.`,
  ];
  if (t.extra_minutes > 0) parts.push(`Includes ${t.extra_minutes} extra minutes for you.`);
  if (t.blank_penalty > 0) parts.push(`Blank answers lose ${Number(t.blank_penalty)}.`);
  if (t.attempts_allowed === null) parts.push('As many attempts as you like.');
  else if (t.attempts_allowed > 1)
    parts.push(`${plural(Math.max(0, t.attempts_allowed - t.attempts_used), 'attempt')} left.`);
  return parts.join(' ');
}
