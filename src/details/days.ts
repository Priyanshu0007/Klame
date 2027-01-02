/** A day of the calendar, such as "2026-03-12". Not a moment, so it is the same in every time zone. */
export type Day = string;
/** How long something lasts, as in ISO 8601: "P2Y", "P18M" or "P90D". */
export type Length = string;

const DAY = 24 * 60 * 60 * 1000;
const FIRST_YEAR = 1990;
const LAST_YEAR = 2099;

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const unitNames = { Y: 'year', M: 'month', D: 'day' } as const;

/** Null when there is no such day, or when no paper would be from then. */
export function toDay(year: number, month: number, day: number): Day | null {
  if (year < FIRST_YEAR || year > LAST_YEAR || month < 1 || month > 12) return null;
  if (day < 1 || day > lastOfMonth(year, month)) return null;
  return write(year, month, day);
}

/** The day it is on this phone at that moment. */
export function dayOf(time: number): Day {
  const date = new Date(time);
  return write(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** A month without that day ends on its last one: a month after 31 January is 28 February. */
export function addLength(from: Day, length: Length): Day {
  const { count, unit } = splitLength(length);
  const { year, month, day } = splitDay(from);
  if (unit === 'D') return dayAt(Date.UTC(year, month - 1, day + count));
  const months = year * 12 + (month - 1) + (unit === 'Y' ? count * 12 : count);
  const endYear = Math.floor(months / 12);
  const endMonth = (months % 12) + 1;
  return write(endYear, endMonth, Math.min(day, lastOfMonth(endYear, endMonth)));
}

export const daysBetween = (from: Day, to: Day) => Math.round((timeOf(to) - timeOf(from)) / DAY);

/** "12 Mar 2026" */
export function formatDay(value: Day) {
  const { year, month, day } = splitDay(value);
  return `${day} ${monthNames[month - 1]} ${year}`;
}

/** "2 years" */
export function formatLength(length: Length) {
  const { count, unit } = splitLength(length);
  return `${count} ${unitNames[unit]}${count === 1 ? '' : 's'}`;
}

export function splitDay(value: Day) {
  const [year, month, day] = value.split('-').map(Number);
  return { year, month, day };
}

export const splitLength = (length: Length) => ({
  count: Number(length.slice(1, -1)),
  unit: length.slice(-1) as keyof typeof unitNames,
});

const write = (year: number, month: number, day: number): Day =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const lastOfMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Counted in UTC, where every day is as long as the next. */
function timeOf(value: Day) {
  const { year, month, day } = splitDay(value);
  return Date.UTC(year, month - 1, day);
}

const dayAt = (time: number): Day => new Date(time).toISOString().slice(0, 10);
