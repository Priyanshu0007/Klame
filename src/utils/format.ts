const number = new Intl.NumberFormat('en-GB');
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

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

/** "3 Dec 2026", for names that have to make sense in later years too. */
export const formatFullDate = (time: number) => `${formatDayMonth(time)} ${new Date(time).getFullYear()}`;

const formatDayMonth = (time: number) => dayMonth.format(time).replace('Sept', 'Sep');
