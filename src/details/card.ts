import type { ReadingState } from '@/store/reading-slice';
import type { VaultDocument } from '@/store/types';

import type { Day } from './days';
import { leftToCheck, saysAnything, summaryOf, titleOf } from './show';

export type Card = {
  isReading: boolean;
  title: string;
  note: string | null;
  /** The paper it is about, when it is only one. */
  paper: string | null;
};

/** What to tell about the papers that were last added, while and after they are read. */
export function cardOf({ card, papers }: ReadingState, documents: VaultDocument[], today: Day): Card | null {
  const added = documents.filter(({ id }) => card?.ids.includes(id));
  if (added.length === 0) return null;
  const only = added.length === 1 ? added[0] : null;

  const left = added.filter(({ id }) => papers[id] === 'waiting' || papers[id] === 'reading').length;
  if (left > 0) {
    const title = only ? `Reading ${only.name}` : `Reading ${added.length - left + 1} of ${added.length} papers`;
    return { isReading: true, title, note: null, paper: only?.id ?? null };
  }

  const read = added.filter(({ details }) => details && saysAnything(details));
  if (read.length === 0) return null;
  if (only?.details) {
    const toCheck = leftToCheck(only.details);
    const title = titleOf(only.details) || only.details.lines.from?.value || only.name;
    const summary = summaryOf(only.details, today);
    const note = [summary !== title && summary, toCheck > 0 && `${toCheck} to check`].filter(Boolean);
    return { isReading: false, title, note: note.join(', ') || null, paper: only.id };
  }
  const toCheck = read.filter(({ details }) => details && leftToCheck(details) > 0).length;
  return {
    isReading: false,
    title: read.length === 1 ? '1 paper read' : `${read.length} papers read`,
    note: toCheck > 0 ? `${toCheck} to check` : null,
    paper: null,
  };
}
