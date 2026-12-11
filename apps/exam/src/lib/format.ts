/** Times are stored in UTC and always shown in India time, whatever the device's zone (UI-05). */
export const APP_TIME_ZONE = 'Asia/Kolkata';

const dateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const dateOnly = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "11 Dec 2026, 10:42 am" in IST, or an em dash when there is no value. */
export function formatDateTime(value: string | Date | null | undefined): string {
  const d = toDate(value);
  return d ? dateTime.format(d) : '—';
}

/** Dates that are already calendar dates (yyyy-mm-dd, e.g. batch start): shown as-is, no zone shift. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = toDate(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00+05:30` : value);
  return d ? dateOnly.format(d) : '—';
}

/** Start and end of an IST calendar day as UTC ISO strings, for date filters. */
export function istDayRange(day: string): { from: string; to: string } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const from = new Date(`${day}T00:00:00+05:30`);
  if (Number.isNaN(from.getTime())) return null;
  const to = new Date(from.getTime() + 24 * 60 * 60 * 1000);
  return { from: from.toISOString(), to: to.toISOString() };
}
