const number = new Intl.NumberFormat('en-GB');
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const hourMinute = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

/** Decimal units, the way phones report storage. */
export function formatSize(bytes: number) {
  const kilobytes = Math.ceil(bytes / 1000);
  if (kilobytes < 1000) return `${kilobytes} KB`;
  return bytes < 999.5e6 ? `${short(bytes / 1e6)} MB` : `${short(bytes / 1e9)} GB`;
}

const short = (value: number) => (value < 9.95 ? value.toFixed(1) : String(Math.round(value)));

export function countLabel(count: number, noun: string) {
  return `${number.format(count)} ${count === 1 ? noun : `${noun}s`}`;
}

/** "3 Dec", or "9 Jun 2025" outside the current year. */
export function formatDate(time: number, now = Date.now()) {
  const sameYear = new Date(time).getFullYear() === new Date(now).getFullYear();
  return sameYear ? formatDayMonth(time) : formatFullDate(time);
}

/** "today at 14:05", or "3 Dec at 14:05". */
export function formatMoment(time: number, now = Date.now()) {
  const isToday = new Date(time).toDateString() === new Date(now).toDateString();
  return `${isToday ? 'today' : formatDate(time, now)} at ${hourMinute.format(time)}`;
}

/** "3 Dec 2026", for names that have to make sense in later years too. */
export const formatFullDate = (time: number) => `${formatDayMonth(time)} ${new Date(time).getFullYear()}`;

const formatDayMonth = (time: number) => dayMonth.format(time).replace('Sept', 'Sep');
