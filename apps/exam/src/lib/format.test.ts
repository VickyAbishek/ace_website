import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, istDayRange } from './format';

describe('formatDateTime (UI-05)', () => {
  it('shows UTC instants in India time', () => {
    // 05:12 UTC is 10:42 IST
    expect(formatDateTime('2026-12-11T05:12:00Z')).toMatch(/11 Dec 2026.*10:42\s?am/i);
  });

  it('crosses midnight correctly', () => {
    // 20:00 UTC on the 10th is 01:30 IST on the 11th
    expect(formatDateTime('2026-12-10T20:00:00Z')).toMatch(/11 Dec 2026.*1:30\s?am/i);
  });

  it('shows a dash for missing or broken values', () => {
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime('not a date')).toBe('—');
  });
});

describe('formatDate', () => {
  it('keeps calendar dates on the same day', () => {
    expect(formatDate('2027-01-05')).toBe('5 Jan 2027');
  });
});

describe('istDayRange', () => {
  it('returns the IST day as a UTC range', () => {
    expect(istDayRange('2026-12-11')).toEqual({
      from: '2026-12-10T18:30:00.000Z',
      to: '2026-12-11T18:30:00.000Z',
    });
  });

  it('rejects anything else', () => {
    expect(istDayRange('11/12/2026')).toBeNull();
    expect(istDayRange('2026-13-45')).toBeNull();
  });
});
