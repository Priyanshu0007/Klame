import { paperName, readNames, recordName } from './names';

const id = 'mjk3x2a1-9f8e7d6c';

test('names say which item they are, which version, and whether it was deleted', () => {
  const live = recordName(`document.${id}`, { stamp: '1766650000000-k3f9' }, 'up1');
  const gone = recordName('folder.invoices', { stamp: '5-', deleted: true });
  const paper = paperName(id, 'up1', `files/${id}.pdf`);
  const { items } = readNames([live, gone, paper]);
  expect(items.get(`document.${id}`)).toEqual({
    name: live,
    stamp: '1766650000000-k3f9',
    deleted: false,
    upload: 'up1',
    paper,
    leftovers: [],
  });
  expect(items.get('folder.invoices')).toEqual({
    name: gone,
    stamp: '5-',
    deleted: true,
    upload: undefined,
    paper: undefined,
    leftovers: [],
  });
});

const record = (stamp: string, upload: string) => recordName('document.a', { stamp }, upload);

test('a record whose own upload is not there has no paper, whatever else is', () => {
  const item = readNames([record('5-a', 'up1'), 'paper.a.up2.pdf']).items.get('document.a');
  expect(item?.paper).toBeUndefined();
  // It may be another phone that is sending it right now.
  expect(item?.leftovers).toEqual([]);
});

test('of two records of one version, the one that has its paper counts', () => {
  const names = [record('5-a', 'up1'), record('5-a', 'up2'), 'paper.a.up1.pdf'];
  for (const listed of [names, [...names].reverse()]) {
    const item = readNames(listed).items.get('document.a');
    expect(item).toMatchObject({ upload: 'up1', paper: 'paper.a.up1.pdf', leftovers: [names[1]] });
  }
});

test('uploads that no record needs are left over once the paper is safe, or deleted', () => {
  const papers = ['paper.a.up1.pdf', 'paper.a.up2.pdf'];
  const kept = readNames([record('5-a', 'up1'), ...papers]).items.get('document.a');
  expect(kept?.leftovers).toEqual(['paper.a.up2.pdf']);
  const deleted = recordName('document.a', { stamp: '6-a', deleted: true });
  const gone = readNames([deleted, record('5-a', 'up1'), ...papers]).items.get('document.a');
  expect(gone?.leftovers.sort()).toEqual([record('5-a', 'up1'), ...papers].sort());
});

test('the newest version counts, whatever order the cloud lists them in', () => {
  const names = ['9-zz', '100-ab', '20-aa'].map((stamp) => recordName('folder.a', { stamp }));
  for (const listed of [names, [...names].reverse()]) {
    const item = readNames(listed).items.get('folder.a');
    expect(item?.stamp).toBe('100-ab');
    expect(item?.leftovers.sort()).toEqual([names[2], names[0]].sort());
  }
});

test('files that are not from Klame are left out', () => {
  const { items } = readNames([
    'Documents',
    '.DS_Store',
    'folder.a.json',
    'folder.a.x-1.json',
    'document.a.5-ab.txt',
    'document.a.5-ab.json',
    'paper.a',
    'paper.../../x.pdf',
  ]);
  expect(items.size).toBe(0);
});
