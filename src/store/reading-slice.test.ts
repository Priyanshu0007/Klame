import { cardClosed, readingEnded, readingQueued, readingReducer, readingStarted } from './reading-slice';
import { vaultCleared } from './vault-slice';

type Action = Parameters<typeof readingReducer>[1];
const after = (...actions: Action[]) => actions.reduce(readingReducer, readingReducer(undefined, { type: 'init' }));

test('a paper waits, is read, and is then done', () => {
  const queued = readingQueued({ ids: ['1', '2'], card: true });
  expect(after(queued)).toEqual({ papers: { 1: 'waiting', 2: 'waiting' }, card: { ids: ['1', '2'] } });
  expect(after(queued, readingStarted('1')).papers).toEqual({ 1: 'reading', 2: 'waiting' });
  const ended = after(queued, readingStarted('1'), readingEnded({ id: '1', failed: false }));
  expect(ended).toEqual({ papers: { 2: 'waiting' }, card: { ids: ['1', '2'] } });
});

test('a paper that could not be read stays noted, until it is tried again', () => {
  const failed = [readingQueued({ ids: ['1'], card: false }), readingEnded({ id: '1', failed: true })];
  expect(after(...failed).papers).toEqual({ 1: 'failed' });
  expect(after(...failed, readingQueued({ ids: ['1'], card: false })).papers).toEqual({ 1: 'waiting' });
});

test('papers added while others are read share their card', () => {
  const both = after(
    readingQueued({ ids: ['1'], card: true }),
    readingStarted('1'),
    readingQueued({ ids: ['2'], card: true })
  );
  expect(both.card).toEqual({ ids: ['1', '2'] });
});

test('papers added after that get a new card', () => {
  const next = after(
    readingQueued({ ids: ['1', '2'], card: true }),
    readingEnded({ id: '1', failed: true }),
    readingEnded({ id: '2', failed: false }),
    readingQueued({ ids: ['3'], card: true })
  );
  expect(next.card).toEqual({ ids: ['3'] });
});

test('a card that was closed does not come back for the same papers', () => {
  const next = after(
    readingQueued({ ids: ['1'], card: true }),
    cardClosed(),
    readingQueued({ ids: ['2'], card: true })
  );
  expect(next.card).toEqual({ ids: ['2'] });
});

test('reading one paper again leaves the card as it is', () => {
  expect(after(readingQueued({ ids: ['1'], card: false })).card).toBeNull();
  const next = after(readingQueued({ ids: ['1'], card: true }), readingQueued({ ids: ['2'], card: false }));
  expect(next.card).toEqual({ ids: ['1'] });
});

test('deleting everything closes the card', () => {
  const cleared = after(readingQueued({ ids: ['1'], card: true }), vaultCleared());
  expect(cleared).toEqual({ papers: {}, card: null });
});
