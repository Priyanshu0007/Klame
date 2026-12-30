import PdfPages from 'pdf-pages';
import { Image, Platform } from 'react-native';

import { doc } from '@/store/test-fixtures';

import { disk } from './test-file-system';
import {
  clearCopies,
  clearScans,
  clearTemporaryCopies,
  hasFile,
  hasStoredFiles,
  importDeps,
  removeDocumentFiles,
  sweepOrphans,
} from './vault-files';

jest.mock('expo-file-system', () => require('./test-file-system'));
jest.mock('expo-image', () => ({ Image: { clearMemoryCache: jest.fn() } }));
jest.mock('pdf-pages', () => ({
  __esModule: true,
  default: { renderPage: jest.fn(), getPageCount: jest.fn() },
}));

const documents = 'app/Documents';
const caches = 'app/Caches';
const put = (...paths: string[]) => paths.forEach((path) => disk.files.set(path, 100));
const left = () => [...disk.files.keys()].sort();

beforeEach(() => disk.clear());

test('a removed paper takes its file, its first page and its drawn pages with it', () => {
  put(`${documents}/files/1.pdf`, `${documents}/pages/1.jpg`, `${caches}/pages/1/0.jpg`);
  put(`${documents}/files/2.pdf`, `${caches}/pages/2/0.jpg`);
  removeDocumentFiles(doc('1'));
  expect(left()).toEqual([`${caches}/pages/2/0.jpg`, `${documents}/files/2.pdf`]);
});

test('a photo that is its own first page is removed too', () => {
  put(`${documents}/files/1.jpg`);
  removeDocumentFiles(doc('1', { file: 'files/1.jpg', page: 'files/1.jpg' }));
  expect(left()).toEqual([]);
});

test('a file that cannot be deleted stops neither the app nor the rest', () => {
  put(`${documents}/files/1.pdf`, `${documents}/pages/1.jpg`);
  disk.locked.add(`${documents}/files/1.pdf`);
  expect(() => removeDocumentFiles(doc('1'))).not.toThrow();
  expect(left()).toEqual([`${documents}/files/1.pdf`]);
});

test('only a whole file counts as being there', () => {
  put(`${documents}/files/1.pdf`);
  expect(hasFile('files/1.pdf', 100)).toBe(true);
  expect(hasFile('files/1.pdf', 101)).toBe(false);
  expect(hasFile('files/2.pdf', 0)).toBe(false);
});

test('files that no paper uses are swept away, and no others', () => {
  put(`${documents}/files/1.pdf`, `${documents}/pages/1.jpg`);
  put(`${documents}/files/old.pdf`, `${documents}/pages/old.jpg`);
  sweepOrphans([doc('1')]);
  expect(left()).toEqual([`${documents}/files/1.pdf`, `${documents}/pages/1.jpg`]);
});

test('knows whether any files are stored', () => {
  expect(hasStoredFiles()).toBe(false);
  put(`${documents}/files/1.pdf`);
  expect(hasStoredFiles()).toBe(true);
});

const copies = [
  `${caches}/DocumentPicker/bill.pdf`,
  `${caches}/previews/bill.jpg`,
  `${caches}/share/Bill.pdf`,
  `${caches}/sync/1/1.pdf`,
];

test('copies for picking, previews, sharing and syncing go, and the papers stay', () => {
  const kept = [`${caches}/pages/1/0.jpg`, `${documents}/files/1.pdf`, 'app/tmp/other/a.pdf'];
  put(...copies, ...kept, 'app/tmp/com.example.app-Inbox/bill.pdf');
  clearTemporaryCopies();
  expect(left()).toEqual(kept.sort());
});

test('deleting everything also removes drawn pages and scans', () => {
  put(...copies, `${caches}/pages/1/0.jpg`, `${documents}/scan/a.jpg`);
  clearCopies();
  expect(left()).toEqual([]);
});

const picture = '0F8FAD5B-D9CB-469F-A165-70867728950E.jpg';

test.each([
  ['ios' as const, `app/tmp/${picture}`, 'app/tmp/holiday.jpg'],
  ['android' as const, `${caches}/VisionCamera_123.jpg`, `${caches}/holiday.jpg`],
])('on %s, a picture the camera left behind goes, and other files stay', (os, leftBehind, other) => {
  jest.replaceProperty(Platform, 'OS', os);
  put(leftBehind, other, `${documents}/scan/a.jpg`);
  clearScans();
  expect(left()).toEqual([other]);
  jest.restoreAllMocks();
});

test('a picked file is moved into the vault, so it is not stored twice', async () => {
  disk.files.set(`${caches}/DocumentPicker/bill.pdf`, 4200);
  const size = await importDeps.store(`file:///${caches}/DocumentPicker/bill.pdf`, 'files/1.pdf');
  expect(size).toBe(4200);
  expect(left()).toEqual([`${documents}/files/1.pdf`]);
});

test('the first page of a PDF is drawn once and kept', async () => {
  jest.mocked(PdfPages.renderPage).mockResolvedValue({ width: 1200, height: 1600 });
  jest.mocked(PdfPages.getPageCount).mockResolvedValue(3);
  expect(await importDeps.readFirstPage('files/1.pdf', '1', 'application/pdf')).toEqual({
    page: 'pages/1.jpg',
    pageCount: 3,
    pageRatio: 0.75,
  });
  expect(PdfPages.renderPage).toHaveBeenCalledWith(
    `file:///${documents}/files/1.pdf`,
    0,
    1200,
    `file:///${documents}/pages/1.jpg`
  );
});

test('a photo is its own first page', async () => {
  const getSize = (async () => ({ width: 300, height: 400 })) as typeof Image.getSize;
  jest.spyOn(Image, 'getSize').mockImplementation(getSize);
  expect(await importDeps.readFirstPage('files/1.jpg', '1', 'image/jpeg')).toEqual({
    page: 'files/1.jpg',
    pageCount: 1,
    pageRatio: 0.75,
  });
});
