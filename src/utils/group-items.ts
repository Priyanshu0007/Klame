import type { DocumentGroup } from '@/store/selectors';
import type { VaultDocument } from '@/store/types';

export type ListItem =
  | { type: 'title'; key: string; title: string }
  | { type: 'row'; key: string; document: VaultDocument }
  | { type: 'pair'; key: string; documents: VaultDocument[] };

/**
 * One flat list of titles and rows, which is what FlashList recycles best.
 * The group called `largeTitle` is laid out as two pages per line.
 */
export function groupItems(groups: DocumentGroup[], largeTitle?: string): ListItem[] {
  return groups.flatMap(({ title, data }): ListItem[] => {
    const heading: ListItem[] =
      title === null ? [] : [{ type: 'title', key: `title:${title}`, title }];
    if (title === null || title !== largeTitle) {
      return [...heading, ...data.map((d): ListItem => ({ type: 'row', key: d.id, document: d }))];
    }
    for (let at = 0; at < data.length; at += 2) {
      heading.push({ type: 'pair', key: `pair:${data[at].id}`, documents: data.slice(at, at + 2) });
    }
    return heading;
  });
}
