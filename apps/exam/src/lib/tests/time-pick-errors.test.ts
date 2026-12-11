import { describe, expect, it } from 'vitest';
import { describeProblem, describeTestError, messageForTestError } from './errors';
import { describePick, type PickResult } from './pick';
import { isoToIstLocal, istLocalToIso, minutesBetween } from './time';

describe('IST window picker (UI-05)', () => {
  it('reads a datetime-local value as India time', () => {
    expect(istLocalToIso('2026-12-20T09:30')).toBe('2026-12-20T04:00:00.000Z');
    expect(istLocalToIso('')).toBeNull();
    expect(istLocalToIso('20/12/2026 09:30')).toBeNull();
  });

  it('shows an instant in India time, whatever the device zone', () => {
    expect(isoToIstLocal('2026-12-20T04:00:00Z')).toBe('2026-12-20T09:30');
    expect(isoToIstLocal('2026-12-31T20:00:00Z')).toBe('2027-01-01T01:30'); // crosses midnight and the year
    expect(isoToIstLocal(null)).toBe('');
    expect(isoToIstLocal('nonsense')).toBe('');
  });

  it('round-trips', () => {
    expect(isoToIstLocal(istLocalToIso('2027-03-01T00:05'))).toBe('2027-03-01T00:05');
  });

  it('measures the window in minutes', () => {
    expect(minutesBetween('2026-12-20T04:00:00Z', '2026-12-20T05:30:00Z')).toBe(90);
    expect(minutesBetween(null, '2026-12-20T05:30:00Z')).toBeNull();
  });
});

const result = (p: Partial<PickResult>): PickResult => ({
  requested: 5,
  matching: 20,
  fresh: 20,
  repeats: 0,
  questions: Array.from({ length: 5 }, () => ({}) as PickResult['questions'][number]),
  ...p,
});

describe('smart pick summary (TST-08)', () => {
  it('confirms a clean pick', () => {
    expect(describePick(result({}))).toEqual({
      tone: 'ok',
      message: 'Picked 5 questions, none used recently.',
    });
  });

  it('says how many repeats were added', () => {
    expect(describePick(result({ fresh: 3, repeats: 2 }))).toEqual({
      tone: 'warn',
      message: 'Only 3 unused questions match. Added 2 repeats, the least recently used.',
    });
  });

  it('shows how many are available when too few match', () => {
    const r = result({
      requested: 10,
      matching: 4,
      fresh: 3,
      repeats: 1,
      questions: result({}).questions.slice(0, 4),
    });
    expect(describePick(r)).toEqual({
      tone: 'warn',
      message: 'Only 4 questions match these filters, so all 4 were picked. 1 of them is a repeat.',
    });
  });

  it('handles no match', () => {
    expect(describePick(result({ matching: 0, fresh: 0, questions: [] })).tone).toBe('err');
  });
});

describe('test builder messages (UI-04)', () => {
  it('maps codes with details', () => {
    expect(describeTestError('DUPLICATE_QUESTION:Q-12')).toBe('Q-12 is in the test twice. Remove one copy.');
    expect(describeTestError('TEST_LOCKED')).toMatch(/Duplicate it/);
    expect(describeTestError('NOT_ACTIVE')).toMatch(/not active/);
    expect(describeTestError('SOMETHING_NEW')).toMatch(/call the ACE office/);
  });

  it('reads supabase errors', () => {
    expect(messageForTestError({ code: 'P0001', message: 'WINDOW_SHORTEN_LOCKED' })).toMatch(
      /only close later/,
    );
    expect(messageForTestError(null)).toMatch(/Something went wrong/);
  });

  it('turns checklist problems into actions on the right step (TST-01)', () => {
    expect(describeProblem({ code: 'NO_ASSIGNMENT', detail: '' })).toEqual({
      step: 'assign',
      text: 'Assign at least one batch or student.',
    });
    expect(describeProblem({ code: 'EMPTY_SECTION', detail: 'English, GK' }).text).toBe(
      'These sections are empty: English, GK. Add questions or remove them.',
    );
    expect(describeProblem({ code: 'ARCHIVED_QUESTION', detail: 'Q-4' }).text).toBe(
      'Archived question is still in the test: Q-4. Remove or restore it.',
    );
    expect(describeProblem({ code: 'WINDOW_PAST', detail: '' }).step).toBe('rules');
  });
});
