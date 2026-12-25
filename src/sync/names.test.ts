import { paperName, readNames, recordName } from './names';

const id = 'mjk3x2a1-9f8e7d6c';

test('names say which item they are, which version, and whether it was deleted', () => {
  const live = recordName(`document.${id}`, { stamp: '1766650000000-k3f9' });
  const gone = recordName('folder.invoices', { stamp: '5-', deleted: true });
  const { items, papers } = readNames([live, gone, paperName(id, `files/${id}.pdf`)]);
  expect(items.get(`document.${id}`)).toEqual({
    name: live,
    stamp: '1766650000000-k3f9',
    deleted: false,
    older: [],
  });
  expect(items.get('folder.invoices')).toEqual({ name: gone, stamp: '5-', deleted: true, older: [] });
  expect(papers.get(id)).toBe(`paper.${id}.pdf`);
});

test('the newest version counts, whatever order the cloud lists them in', () => {
  const names = ['9-zz', '100-ab', '20-aa'].map((stamp) => recordName('folder.a', { stamp }));
  for (const listed of [names, [...names].reverse()]) {
    const item = readNames(listed).items.get('folder.a');
    expect(item?.stamp).toBe('100-ab');
    expect(item?.older.sort()).toEqual([names[2], names[0]].sort());
  }
});

test('files that are not from Klame are left out', () => {
  const { items, papers } = readNames([
    'Documents',
    '.DS_Store',
    'folder.a.json',
    'folder.a.x-1.json',
    'document.a.5-ab.txt',
    'paper.a',
    'paper.../../x.pdf',
  ]);
  expect(items.size + papers.size).toBe(0);
});
