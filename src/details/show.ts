import { addLength, daysBetween, formatDay, formatLength, type Day } from './days';
import { kinds, lineTypes, type Line, type LineKey, type PaperDetails } from './types';

/** From here on, the days that are left say more than the date. */
const SOON = 30;

const has = (details: PaperDetails, key: LineKey) => kinds[details.kind].lines.some(([k]) => k === key);

/** What a line says, or nothing when it is empty or not a part of this kind of paper. */
const valueOf = (details: PaperDetails, key: LineKey) =>
  (has(details, key) && details.lines[key]?.value) || undefined;

/** A line's value, as it is written for people. */
export function valueText(key: LineKey, value: string) {
  const type = lineTypes[key];
  return type === 'day' ? formatDay(value) : type === 'length' ? formatLength(value) : value;
}

/** The last day of a warranty, guarantee or policy: as stated, or worked out from how long it lasts. */
export function endOf(details: PaperDetails): Line | undefined {
  if (!has(details, 'end')) return undefined;
  const { end, date, length } = details.lines;
  if (end) return end.value ? end : undefined;
  if (!valueOf(details, 'date') || !valueOf(details, 'length') || !date || !length) return undefined;
  return { value: addLength(date.value, length.value), sure: date.sure && length.sure };
}

/** The one thing about a paper that is worth a line. Null when nothing is known. */
export const summaryOf = (details: PaperDetails, today: Day) => headlineOf(details, today)?.text ?? null;

/** The same for a list, where nothing else tells that it has to be checked. */
export function rowSummaryOf(details: PaperDetails, today: Day) {
  const headline = headlineOf(details, today);
  return headline && (headline.sure ? headline.text : `${headline.text}, check this`);
}

function headlineOf(details: PaperDetails, today: Day): { text: string; sure: boolean } | null {
  const end = endOf(details);
  if (end) return { text: coverUntil(end.value, daysBetween(today, end.value)), sure: end.sure };

  const sure = (...keys: LineKey[]) => keys.every((key) => !valueOf(details, key) || details.lines[key]?.sure);
  const total = valueOf(details, 'total');
  const due = valueOf(details, 'due');
  const date = valueOf(details, 'date');
  if (due) {
    return { text: total ? `${total} due ${formatDay(due)}` : `Due ${formatDay(due)}`, sure: sure('total', 'due') };
  }
  if (total && date) return { text: `${total} on ${formatDay(date)}`, sure: sure('total', 'date') };
  const text = total ?? (date && formatDay(date));
  return text ? { text, sure: sure('total', 'date') } : null;
}

function coverUntil(end: Day, daysLeft: number) {
  if (daysLeft < 0) return `Cover ended ${formatDay(end)}`;
  if (daysLeft === 0) return 'Cover ends today';
  if (daysLeft === 1) return 'Cover ends tomorrow';
  return daysLeft <= SOON ? `Cover ends in ${daysLeft} days` : `Covered until ${formatDay(end)}`;
}

/** False when there was nothing to find, or the user emptied every line. */
export const saysAnything = (details: PaperDetails) =>
  Object.values(details.lines).some(({ value }) => value !== '');

/** How many of the lines that show a value have to be checked. */
export const leftToCheck = (details: PaperDetails) =>
  kinds[details.kind].lines.filter(([key]) => {
    const line = details.lines[key];
    return line?.value && !line.sure;
  }).length;
