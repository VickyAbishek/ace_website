/**
 * The exam timer (PLAN §6.8, TEST-PLAN ATT-14). Every RPC returns `server_now`; the difference from the
 * device clock is the offset, so a phone whose clock is wrong still counts down to the server's deadline.
 */

export type TimerTone = 'normal' | 'amber' | 'red';

export const AMBER_AT_MS = 5 * 60_000;
export const RED_AT_MS = 60_000;

/** Milliseconds to add to `Date.now()` to get the server's time. */
export function offsetFrom(serverNow: string, deviceNow: number): number {
  return Date.parse(serverNow) - deviceNow;
}

/** Time left in ms (never negative), or null for an untimed attempt. */
export function remainingMs(deadline: string | null, deviceNow: number, offset: number): number | null {
  if (!deadline) return null;
  return Math.max(0, Date.parse(deadline) - (deviceNow + offset));
}

export function timerTone(ms: number | null): TimerTone {
  if (ms === null) return 'normal';
  if (ms <= RED_AT_MS) return 'red';
  if (ms <= AMBER_AT_MS) return 'amber';
  return 'normal';
}

const two = (n: number) => String(n).padStart(2, '0');

/** "1:12:48" or "04:51". Rounds up, so the clock shows 00:00 only when the time is really up. */
export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}
