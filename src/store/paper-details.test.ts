import type { PaperDetails } from '@/details/types';

import { rootReducer } from './root';
import { doc, folder, stateWith } from './test-fixtures';
import { detailsRead, documentRemoved, kindChosen, lineConfirmed, lineEdited } from './vault-slice';

type Action = Parameters<typeof rootReducer>[1];

const read: PaperDetails = {
  kind: 'purchase',
  lines: {
    date: { value: '2026-03-12', sure: false },
    total: { value: '₹54,990', sure: true },
  },
};
/** What the paper's details are after these actions, when it has never been read before. */
const detailsAfter = (...actions: Action[]) =>
  actions.reduce(rootReducer, stateWith([folder('a')], [doc('1')])).vault.documents[0]?.details;

test('a paper that was read has details', () => {
  expect(detailsAfter(detailsRead({ id: '1', details: read }))).toEqual(read);
});

test('a reading never replaces what the user entered', () => {
  const after = detailsAfter(
    lineEdited({ id: '1', key: 'date', value: '2026-03-13' }),
    detailsRead({ id: '1', details: read })
  );
  expect(after?.kind).toBe('purchase');
  expect(after?.lines.date).toEqual({ value: '2026-03-13', sure: true, mine: true });
  expect(after?.lines.total).toEqual({ value: '₹54,990', sure: true });
});

test('a later reading replaces an earlier one', () => {
  const again: PaperDetails = { kind: 'bill', lines: { due: { value: '2026-04-05', sure: true } } };
  expect(
    detailsAfter(detailsRead({ id: '1', details: read }), detailsRead({ id: '1', details: again }))
  ).toEqual(again);
});

test('a line the user emptied stays empty', () => {
  const after = detailsAfter(
    lineEdited({ id: '1', key: 'total', value: '' }),
    detailsRead({ id: '1', details: read })
  );
  expect(after?.lines.total).toEqual({ value: '', sure: true, mine: true });
});

test('confirming a line keeps its value, also when the paper is read again', () => {
  const after = detailsAfter(
    detailsRead({ id: '1', details: read }),
    lineConfirmed({ id: '1', key: 'date' }),
    detailsRead({ id: '1', details: { kind: 'purchase', lines: {} } })
  );
  expect(after?.lines).toEqual({ date: { value: '2026-03-12', sure: true, mine: true } });
});

test('there is nothing to confirm in a line that was not found', () => {
  const actions = [detailsRead({ id: '1', details: read }), lineConfirmed({ id: '1', key: 'from' })];
  expect(detailsAfter(...actions)).toEqual(read);
});

test('choosing a type keeps only what the user entered', () => {
  const after = detailsAfter(
    detailsRead({ id: '1', details: read }),
    lineEdited({ id: '1', key: 'from', value: 'Croma' }),
    kindChosen({ id: '1', kind: 'service' })
  );
  expect(after).toEqual({
    kind: 'service',
    kindMine: true,
    lines: { from: { value: 'Croma', sure: true, mine: true } },
  });
});

test('a reading for another type than the user chose is dropped', () => {
  const chosen = kindChosen({ id: '1', kind: 'bill' });
  expect(detailsAfter(chosen, detailsRead({ id: '1', details: read }))).toEqual({
    kind: 'bill',
    kindMine: true,
    lines: {},
  });
  const bill: PaperDetails = { kind: 'bill', lines: { due: { value: '2026-04-05', sure: true } } };
  expect(detailsAfter(chosen, detailsRead({ id: '1', details: bill }))).toEqual({ ...bill, kindMine: true });
});

test('editing a paper that was never read gives it details', () => {
  expect(detailsAfter(lineEdited({ id: '1', key: 'total', value: '₹500' }))).toEqual({
    kind: 'other',
    lines: { total: { value: '₹500', sure: true, mine: true } },
  });
});

test('a paper that was deleted while it was read stays deleted', () => {
  const before = rootReducer(stateWith([folder('a')], [doc('1')]), documentRemoved('1'));
  const actions = [
    detailsRead({ id: '1', details: read }),
    lineEdited({ id: '1', key: 'total', value: '₹500' }),
    lineConfirmed({ id: '1', key: 'date' }),
    kindChosen({ id: '1', kind: 'bill' }),
  ];
  for (const action of actions) expect(rootReducer(before, action).vault).toEqual(before.vault);
});
