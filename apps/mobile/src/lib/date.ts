const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

export function toDateString(d: Date): string {
  const y = String(d.getFullYear()).padStart(4, '0');
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromDateString(dateStr: string): Date {
  const [yStr, mStr, dStr] = dateStr.split('-');
  return new Date(Number(yStr), Number(mStr || 1) - 1, Number(dStr || 1));
}

export function isValidDateString(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const [yStr, mStr, dStr] = s.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function isValidTimeString(s: string): boolean {
  return TIME_RE.test(s);
}

export function nextDateString(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [yStr, mStr, dStr] = dateStr.split('-');
  const dt = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + 1));
  const y = String(dt.getUTCFullYear()).padStart(4, '0');
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseTaskHour(time?: string): number | null {
  if (!time || !TIME_RE.test(time)) return null;
  return Number(time.slice(0, 2));
}

export function formatTaskTime(time: string): string {
  if (!TIME_RE.test(time)) return time;
  const hh = Number(time.slice(0, 2));
  const mm = Number(time.slice(3, 5));
  return new Date(2000, 0, 1, hh, mm).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatShortDate(dateStr: string): string {
  if (!DATE_RE.test(dateStr)) return dateStr;
  const [, mStr, dStr] = dateStr.split('-');
  const m = Number(mStr);
  const d = Number(dStr);
  return `${MONTHS_SHORT[m - 1] ?? mStr} ${d}`;
}
