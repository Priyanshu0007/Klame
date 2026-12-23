import { nextFolderColor } from './colors';

test('a new folder takes the first colour no folder uses', () => {
  expect(nextFolderColor(['gold', 'lilac', 'tomato', 'sky'])).toBe('fern');
});

test('colours repeat in order once all are taken', () => {
  const all = ['gold', 'fern', 'tomato', 'sky', 'lilac', 'stone'] as const;
  expect(nextFolderColor([...all])).toBe('gold');
  expect(nextFolderColor([...all, 'gold'])).toBe('fern');
});
