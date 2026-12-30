import { shareAsync } from 'expo-sharing';

import { doc } from '@/store/test-fixtures';

import { shareDocument } from './share-document';
import { disk } from './test-file-system';

jest.mock('expo-file-system', () => require('./test-file-system'));
jest.mock('expo-image', () => ({}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('pdf-pages', () => ({}));

const stored = 'app/Documents/files/1.pdf';

beforeEach(() => {
  disk.clear();
  disk.files.set(stored, 100);
});

test('shares a copy under the name of the paper, and keeps the paper', async () => {
  await shareDocument(doc('1', { name: 'Water bill' }));
  expect(shareAsync).toHaveBeenCalledWith('file:///app/Caches/share/Water bill.pdf', {
    mimeType: 'application/pdf',
    dialogTitle: 'Water bill',
  });
  expect([...disk.files.keys()]).toEqual([stored, 'app/Caches/share/Water bill.pdf']);
});

test('only the latest shared copy is kept', async () => {
  await shareDocument(doc('1', { name: 'Old' }));
  await shareDocument(doc('1', { name: 'New' }));
  expect([...disk.files.keys()]).toEqual([stored, 'app/Caches/share/New.pdf']);
});

test('a paper whose file is gone cannot be shared', async () => {
  disk.clear();
  await expect(shareDocument(doc('1'))).rejects.toThrow();
});
