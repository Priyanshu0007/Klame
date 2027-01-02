import { onPapersAdded, store } from '@/store';

import { readPages } from './read-pages';
import { makeReader } from './reader';
import { regionOf } from './region';

const reader = makeReader({ pages: readPages, store, now: Date.now, region: regionOf() });

/** Reads papers that are added on this phone. Those from other phones come with their details. */
export const startReading = () => onPapersAdded((ids) => void reader.add(ids, { card: true }));

/** For one the user is looking at: read for the first time, again, or as the type they chose. */
export const readPaper = (id: string) => void reader.add([id]);
