import { doc } from '@/store/test-fixtures';

import { groupItems } from './group-items';

const kinds = (items: ReturnType<typeof groupItems>) =>
  items.map((item) =>
    item.type === 'title' ? item.title : item.type === 'row' ? item.document.id : item.documents.map((d) => d.id)
  );

test('puts each title before its rows and skips missing titles', () => {
  const groups = [
    { title: 'December', data: [doc('1'), doc('2')] },
    { title: null, data: [doc('3')] },
  ];
  expect(kinds(groupItems(groups))).toEqual(['December', '1', '2', '3']);
});

test('large groups are shown as pairs of pages', () => {
  const groups = [
    { title: 'Today', data: [doc('1'), doc('2'), doc('3')] },
    { title: 'Earlier', data: [doc('4')] },
  ];
  expect(kinds(groupItems(groups, 'Today'))).toEqual(['Today', ['1', '2'], ['3'], 'Earlier', '4']);
});

test('every key is unique', () => {
  const groups = [{ title: 'Today', data: [doc('1'), doc('2')] }, { title: 'Earlier', data: [doc('3')] }];
  const keys = groupItems(groups, 'Today').map((item) => item.key);
  expect(new Set(keys).size).toBe(keys.length);
});
