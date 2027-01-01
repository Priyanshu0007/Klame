import { formatDay, splitDay, type Day } from '@/details/days';
import { endOf, titleOf } from '@/details/show';
import type { PaperKind } from '@/details/types';
import type { VaultDocument } from '@/store/types';

export type Reminder = {
  id: string;
  documentId: string;
  at: number;
  title: string;
  body: string;
};

/** The second is for what has too little time left for the first. */
const DAYS_BEFORE = [30, 7];
const HOUR = 10;
/** An iPhone keeps 64 at most, and drops the rest without a word. */
const AT_MOST = 50;

const ending: Partial<Record<PaperKind, string>> = {
  purchase: 'Warranty ends',
  service: 'Guarantee ends',
  insurance: 'Policy ends',
  government: 'Document expires',
};

/** The reminders the phone should have for these papers, the soonest first. */
export const remindersFor = (documents: VaultDocument[], now: number): Reminder[] =>
  documents
    .flatMap((document) => reminderFor(document, now) ?? [])
    .sort((a, b) => a.at - b.at)
    .slice(0, AT_MOST);

function reminderFor({ id, name, details }: VaultDocument, now: number): Reminder | null {
  const end = details && endOf(details);
  const what = details && ending[details.kind];
  if (!end || !what) return null;
  const at = DAYS_BEFORE.map((days) => timeBefore(end.value, days)).find((time) => time > now);
  if (at === undefined) return null;
  const about = [titleOf(details), details.lines.from?.value, name].filter(Boolean).join(', ');
  return {
    id: `end-${id}`,
    documentId: id,
    at,
    // Phones show one line of it, so nothing long may come before the day.
    title: `${what} ${formatDay(end.value)}`,
    body: end.sure ? about : `Check this date. ${about}`,
  };
}

/** In the time of the place where the phone is. */
function timeBefore(end: Day, days: number) {
  const { year, month, day } = splitDay(end);
  return new Date(year, month - 1, day - days, HOUR).getTime();
}
