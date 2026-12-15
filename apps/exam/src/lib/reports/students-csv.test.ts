import { describe, expect, it } from 'vitest';
import { BOM } from './csv';
import { STUDENT_CSV_HEADER, studentsCsv } from './students-csv';
import type { ReportStudent } from './types';

const row = (over: Partial<ReportStudent>): ReportStudent => ({
  rank: 1,
  person_id: 'p1',
  full_name: 'Selvi Student',
  roll_no: 'R001',
  attempt_id: 'a1',
  attempt_no: 1,
  status: 'submitted',
  score: '2.750',
  max_score: '4.000',
  percentage: '68.8',
  n_correct: 3,
  n_wrong: 1,
  n_unanswered: 0,
  started_at: '2026-12-11T04:30:00Z',
  submitted_at: '2026-12-11T05:10:00Z',
  time_ms: 2_400_000,
  focus_lost: 2,
  attempts: 1,
  ...over,
});

describe('studentsCsv (RPT-05)', () => {
  it('writes one line per student in rank order with IST times and minutes taken', () => {
    const csv = studentsCsv([
      row({}),
      row({
        rank: 2,
        full_name: 'செந்தில், K',
        roll_no: null,
        score: '-0.250',
        status: 'auto_submitted',
        time_ms: null,
      }),
    ]);
    const lines = csv.slice(BOM.length).split('\r\n');
    expect(lines[0]).toBe(STUDENT_CSV_HEADER.join(','));
    expect(lines[1]).toBe('1,Selvi Student,R001,2.75,4,68.8,3,1,0,40,2,Submitted,2026-12-11 10:40');
    expect(lines[2]).toBe('2,"செந்தில், K",,-0.25,4,68.8,3,1,0,,2,Time ran out,2026-12-11 10:40');
  });
});
