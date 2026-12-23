import { importDocuments, type ImportDeps, type PickedFile } from './import-documents';
import { orphanedFiles } from './orphans';

const picked = (name: string, over: Partial<PickedFile> = {}): PickedFile => ({
  uri: `file:///cache/${name}`,
  name,
  size: 10,
  mimeType: 'application/pdf',
  ...over,
});

const deps = (over: Partial<ImportDeps> = {}): ImportDeps => {
  let next = 0;
  return {
    createId: () => `id${++next}`,
    now: () => 1000,
    store: async () => 10,
    discard: () => {},
    readFirstPage: async (file, id) => ({ page: `pages/${id}.jpg`, pageCount: 3, pageRatio: 0.7 }),
    ...over,
  };
};

test('stores relative names without the extension in the title', async () => {
  const { added, failed } = await importDocuments([picked('Home policy.pdf')], 'a', [], deps());
  expect(failed).toEqual([]);
  expect(added).toEqual([
    {
      id: 'id1',
      folderId: 'a',
      name: 'Home policy',
      file: 'files/id1.pdf',
      page: 'pages/id1.jpg',
      pageCount: 3,
      pageRatio: 0.7,
      mimeType: 'application/pdf',
      size: 10,
      addedAt: 1000,
      openedAt: null,
    },
  ]);
});

test('one failed file does not stop the others and leaves no record', async () => {
  const store = async (uri: string) => {
    if (uri.includes('two')) throw new Error('No space left');
    return 10;
  };
  const { added, failed } = await importDocuments(
    [picked('one.pdf'), picked('two.pdf'), picked('three.pdf')],
    'a',
    [],
    deps({ store })
  );
  expect(added.map((d) => d.name)).toEqual(['one', 'three']);
  expect(failed).toEqual(['two.pdf']);
});

test('a file whose first page cannot be drawn is still added', async () => {
  const readFirstPage = async () => {
    throw new Error('ERR_PDF_LOCKED');
  };
  const { added } = await importDocuments([picked('locked.pdf')], 'a', [], deps({ readFirstPage }));
  expect(added[0]).toMatchObject({ page: null, pageCount: 0 });
  expect(added[0].pageRatio).toBeGreaterThan(0);
});

test('repeated names get a number, whatever their case', async () => {
  const { added } = await importDocuments(
    [picked('Bill.pdf'), picked('bill.pdf')],
    'a',
    ['Bill', 'Other'],
    deps()
  );
  expect(added.map((d) => d.name)).toEqual(['Bill 2', 'bill 3']);
});

test.each([
  ['scan', 'image/jpeg', 'files/id1.jpg'],
  ['photo.HEIC', 'image/heic', 'files/id1.heic'],
  ['bill', 'application/pdf', 'files/id1.pdf'],
  ['odd.p/d f', 'application/pdf', 'files/id1.pdf'],
])('%s (%s) is stored as %s', async (name, mimeType, file) => {
  const { added } = await importDocuments([picked(name, { mimeType })], 'a', [], deps());
  expect(added[0].file).toBe(file);
});

test('a type is worked out from the name when the picker gives none', async () => {
  const { added } = await importDocuments(
    [picked('a.pdf', { mimeType: undefined }), picked('b.PNG', { mimeType: undefined })],
    'a',
    [],
    deps()
  );
  expect(added.map((d) => d.mimeType)).toEqual(['application/pdf', 'image/png']);
});

test('files with no record are orphans', () => {
  const documents = [
    { file: 'files/1.pdf', page: 'pages/1.jpg' },
    { file: 'files/2.jpg', page: 'files/2.jpg' },
    { file: 'files/3.pdf', page: null },
  ];
  const onDisk = ['files/1.pdf', 'pages/1.jpg', 'files/2.jpg', 'files/3.pdf', 'files/9.pdf', 'pages/9.jpg'];
  expect(orphanedFiles(onDisk, documents)).toEqual(['files/9.pdf', 'pages/9.jpg']);
});
