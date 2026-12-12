import { describe, expect, it } from 'vitest';
import { formatDuration, formatMarksAwarded, formatScore, ordinal, outcomeOf } from './format';

describe('result formatting', () => {
  it('prints scores without trailing zeros and with a real minus', () => {
    expect(formatScore(5.5)).toBe('5.5');
    expect(formatScore('3.000')).toBe('3');
    expect(formatScore(-0.25)).toBe('−0.25');
    expect(formatScore(-0.999)).toBe('−0.999');
    expect(formatScore(-0)).toBe('0');
    expect(formatScore(null)).toBe('–');
    expect(formatScore('x')).toBe('–');
  });

  it('signs per-question marks', () => {
    expect(formatMarksAwarded(2)).toBe('+2');
    expect(formatMarksAwarded(-0.5)).toBe('−0.5');
    expect(formatMarksAwarded(0)).toBe('0');
    expect(formatMarksAwarded(null)).toBe('–');
  });

  it('reads durations and ordinals', () => {
    expect(formatDuration(42_000)).toBe('42 s');
    expect(formatDuration(95_000)).toBe('1 min 35 s');
    expect(formatDuration(3_600_000)).toBe('60 min');
    expect(formatDuration(null)).toBe('–');
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '23rd',
      '101st',
    ]);
  });

  it('names each outcome, item status first', () => {
    const base = { status: 'active' as const, is_correct: null, answer: { not_known: false } };
    expect(outcomeOf({ ...base, is_correct: true })).toBe('correct');
    expect(outcomeOf({ ...base, is_correct: false })).toBe('wrong');
    expect(outcomeOf(base)).toBe('blank');
    expect(outcomeOf({ ...base, answer: { not_known: true } })).toBe('not_known');
    expect(outcomeOf({ ...base, status: 'bonus', is_correct: false })).toBe('bonus');
    expect(outcomeOf({ ...base, status: 'dropped', is_correct: true })).toBe('dropped');
  });
});
