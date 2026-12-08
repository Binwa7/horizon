/** Dates are handled as local calendar days in YYYY-MM-DD form. */

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12);
}

export function addDays(s: string, n: number): string {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000);
}

export function today(): string {
  return toISO(new Date());
}

/** "2026-03" */
export function monthOf(s: string): string {
  return s.slice(0, 7);
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1, 12);
  return toISO(d).slice(0, 7);
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

/** 0 = Monday … 6 = Sunday */
export function weekdayMon(s: string): number {
  return (fromISO(s).getDay() + 6) % 7;
}

export function formatDay(s: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  return fromISO(s).toLocaleDateString('en-GB', opts);
}

export function formatMonth(month: string): string {
  return fromISO(`${month}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}
