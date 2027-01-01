import PdfPages from 'pdf-pages';
import TextReader from 'text-reader';

import { disk } from '@/files/test-file-system';
import { doc } from '@/store/test-fixtures';

import { readPages } from './read-pages';

jest.mock('expo-file-system', () => require('@/files/test-file-system'));
jest.mock('expo-image', () => ({ Image: {} }));
jest.mock('pdf-pages', () => ({ __esModule: true, default: { renderPage: jest.fn() } }));
jest.mock('text-reader', () => ({ __esModule: true, default: { readLines: jest.fn() } }));

const renderPage = jest.mocked(PdfPages.renderPage);
const readLines = jest.mocked(TextReader.readLines);
const line = (text: string) => ({ text, x: 0, y: 0, width: 1, height: 1, confidence: 1 });
const drawn = (index: number) => `file:///app/Caches/pages/1/text-${index}.jpg`;

beforeEach(() => {
  disk.clear();
  renderPage.mockReset().mockImplementation(async (_, __, ___, destination) => {
    disk.files.set(destination.replace('file:///', ''), 1);
    return { width: 2600, height: 3600 };
  });
  readLines.mockReset().mockImplementation(async (uri) => [line(uri)]);
});

test('the pages of a PDF are drawn, read and removed again', async () => {
  const pages = await readPages(doc('1', { pageCount: 2 }));
  expect(renderPage.mock.calls).toEqual([
    ['file:///app/Documents/files/1.pdf', 0, 2600, drawn(0)],
    ['file:///app/Documents/files/1.pdf', 1, 2600, drawn(1)],
  ]);
  expect(pages).toEqual([[line(drawn(0))], [line(drawn(1))]]);
  expect([...disk.files.keys()]).toEqual([]);
});

test('only the first five pages are read', async () => {
  expect(await readPages(doc('1', { pageCount: 80 }))).toHaveLength(5);
});

test('a picture is read as it is', async () => {
  const photo = doc('1', { file: 'files/1.jpg', page: 'files/1.jpg', mimeType: 'image/jpeg' });
  expect(await readPages(photo)).toEqual([[line('file:///app/Documents/files/1.jpg')]]);
  expect(renderPage).not.toHaveBeenCalled();
});

test('a drawn page is removed when it cannot be read', async () => {
  readLines.mockRejectedValue(new Error('unreadable'));
  await expect(readPages(doc('1'))).rejects.toThrow('unreadable');
  expect([...disk.files.keys()]).toEqual([]);
});

test('a PDF that could not be opened when it was added is not tried', async () => {
  await expect(readPages(doc('1', { pageCount: 0, page: null }))).rejects.toThrow();
  expect(renderPage).not.toHaveBeenCalled();
});
