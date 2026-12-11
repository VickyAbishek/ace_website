import { APP_TIME_ZONE } from '@/lib/format';

/**
 * The window picker works in India time whatever the device's zone (PLAN §10, UI-05).
 * <input type="datetime-local"> gives "2026-12-20T09:30" with no zone; we read it as IST.
 * India has no daylight saving, so the offset is always +05:30.
 */
const IST_OFFSET = '+05:30';
const LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** "2026-12-20T09:30" (IST) → "2026-12-20T04:00:00.000Z"; '' or invalid → null. */
export function istLocalToIso(local: string): string | null {
  if (!LOCAL_RE.test(local)) return null;
  const d = new Date(`${local}:00${IST_OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** An instant → "2026-12-20T09:30" in IST, for a datetime-local value; null or invalid → ''. */
export function isoToIstLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = Object.fromEntries(parts.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Minutes between two instants (rounded down), or null when either is missing. */
export function minutesBetween(from: string | null, to: string | null): number | null {
  if (!from || !to) return null;
  const ms = new Date(to).getTime() - new Date(from).getTime();
  return Number.isNaN(ms) ? null : Math.floor(ms / 60000);
}
