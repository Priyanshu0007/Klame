import type { TextLine } from 'text-reader';

import { cardClosed, readingEnded, readingQueued, readingStarted } from '@/store/reading-slice';
import type { RootState } from '@/store/root';
import type { VaultDocument } from '@/store/types';
import { detailsRead } from '@/store/vault-slice';

import { dayOf } from './days';
import { readDetails } from './read-details';
import type { Region } from './region';
import { saysAnything } from './show';

type Deps = {
  pages(document: VaultDocument): Promise<TextLine[][]>;
  store: { getState(): RootState; dispatch(action: { type: string }): unknown };
  now(): number;
  region: Region;
};

/** Reads papers one after the other, so that a phone is never busy with more than one. */
export function makeReader({ pages, store, now, region }: Deps) {
  const queue: string[] = [];
  let running: Promise<void> | null = null;
  /** What was read last. Looking at the same paper as another type is then immediate. */
  let last: { id: string; pages: TextLine[][] } | null = null;

  const find = (id: string) => store.getState().vault.documents.find((d) => d.id === id);

  async function readOne(id: string) {
    const document = find(id);
    if (!document) {
      store.dispatch(readingEnded({ id, failed: false }));
      return;
    }
    store.dispatch(readingStarted(id));
    let failed = false;
    try {
      const text = last?.id === id ? last.pages : await pages(document);
      last = { id, pages: text };
      // As it is now: the user may have chosen a type in the meantime.
      const known = find(id)?.details;
      const kind = known?.kindMine && known.kind;
      const details = readDetails(text, { ...region, today: dayOf(now()), ...(kind && { kind }) });
      store.dispatch(detailsRead({ id, details }));
    } catch {
      failed = find(id) !== undefined;
    }
    store.dispatch(readingEnded({ id, failed }));
  }

  async function run() {
    for (let id = queue.shift(); id !== undefined; id = queue.shift()) await readOne(id);
    running = null;
    const { card } = store.getState().reading;
    if (card && !card.ids.some(wasFound)) store.dispatch(cardClosed());
  }

  const wasFound = (id: string) => {
    const details = find(id)?.details;
    return details !== undefined && saysAnything(details);
  };

  return {
    /** Settles when everything that is waiting was read. With `card`, the user is told about it. */
    add(ids: string[], { card = false } = {}): Promise<void> {
      const { papers } = store.getState().reading;
      // One that is being read already takes a newly chosen type into account when it is done.
      const fresh = ids.filter((id) => papers[id] !== 'waiting' && papers[id] !== 'reading');
      if (fresh.length === 0) return running ?? Promise.resolve();
      store.dispatch(readingQueued({ ids: fresh, card }));
      queue.push(...fresh);
      running ??= run();
      return running;
    },
  };
}
