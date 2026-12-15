import { APP_TIME_ZONE } from '@/lib/format';
import { type CsvValue, toCsv } from './csv';
import type { ReportStudent } from './types';

/** The test report's student table as CSV (PLAN §8.7). Numbers stay numbers so a spreadsheet can sum them. */

export const STUDENT_CSV_HEADER = [
  'Rank',
  'Name',
  'Roll no',
  'Score',
  'Max score',
  'Percentage',
  'Correct',
  'Wrong',
  'Not answered',
  'Minutes taken',
  'Left the tab',
  'Status',
  'Submitted (IST)',
] as const;

const STATUS: Record<ReportStudent['status'], string> = {
  submitted: 'Submitted',
  auto_submitted: 'Time ran out',
};

const istParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** "2026-12-11 10:40" in India time: sortable, and Excel reads it as a date. */
export function istStamp(value: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const p = Object.fromEntries(istParts.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

const num = (v: number | string | null): number | null => {
  if (v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export function studentsCsv(students: readonly ReportStudent[]): string {
  const rows: CsvValue[][] = students.map((s) => [
    s.rank,
    s.full_name,
    s.roll_no,
    num(s.score),
    num(s.max_score),
    num(s.percentage),
    s.n_correct,
    s.n_wrong,
    s.n_unanswered,
    s.time_ms === null ? null : Math.round(s.time_ms / 60_000),
    s.focus_lost,
    STATUS[s.status],
    istStamp(s.submitted_at),
  ]);
  return toCsv(STUDENT_CSV_HEADER, rows);
}
