import { describe, expect, it } from 'vitest';
import { formatClock, offsetFrom, remainingMs, timerTone } from './timer';

/** ATT-14: the timer trusts the server's clock, not the device's. */
describe('timer', () => {
  const server = Date.parse('2026-12-11T10:00:00Z');

  it('measures the offset between the server and this device', () => {
    const deviceAhead = server + 7 * 60_000; // device clock 7 minutes fast
    expect(offsetFrom('2026-12-11T10:00:00Z', deviceAhead)).toBe(-7 * 60_000);
  });

  it('shows the right time left even when the device clock is 7 minutes off', () => {
    const deadline = '2026-12-11T10:30:00Z';
    const deviceNow = server + 7 * 60_000;
    const offset = offsetFrom('2026-12-11T10:00:00Z', deviceNow);
    expect(remainingMs(deadline, deviceNow, offset)).toBe(30 * 60_000);
    expect(remainingMs(deadline, deviceNow + 60_000, offset)).toBe(29 * 60_000);
  });

  it('never goes below zero, and an untimed attempt has no limit', () => {
    expect(remainingMs('2026-12-11T09:00:00Z', server, 0)).toBe(0);
    expect(remainingMs(null, server, 0)).toBeNull();
  });

  it('turns amber at 5 minutes and red at 1 minute', () => {
    expect(timerTone(5 * 60_000 + 1)).toBe('normal');
    expect(timerTone(5 * 60_000)).toBe('amber');
    expect(timerTone(60_001)).toBe('amber');
    expect(timerTone(60_000)).toBe('red');
    expect(timerTone(null)).toBe('normal');
  });

  it('formats as h:mm:ss or mm:ss, rounding up so it reaches 00:00 only at the end', () => {
    expect(formatClock(72 * 60_000 + 48_000)).toBe('1:12:48');
    expect(formatClock(4 * 60_000 + 51_000)).toBe('04:51');
    expect(formatClock(400)).toBe('00:01');
    expect(formatClock(0)).toBe('00:00');
  });
});
