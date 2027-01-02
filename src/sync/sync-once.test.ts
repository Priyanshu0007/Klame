import { configureStore } from '@reduxjs/toolkit';

import { noteChanges } from '@/store/note-changes';
import { rootReducer } from '@/store/root';
import { everythingErased } from '@/store/sync-slice';
import { doc, folder, stateWith } from '@/store/test-fixtures';
import type { Folder, VaultDocument } from '@/store/types';
import {
  detailsRead,
  documentMoved,
  documentRemoved,
  documentRenamed,
  documentsAdded,
  folderAdded,
  folderEdited,
  folderRemoved,
  vaultCleared,
  vaultSynced,
  type VaultState,
} from '@/store/vault-slice';

import { mergeItems } from './merge';
import { newUpload, paperName, readNames } from './names';
import { SyncError, syncOnce, type Cloud, type Phone } from './sync-once';

let clock = 1000;
beforeEach(() => {
  clock = 1000;
});

const contentOf = (id: string) => `the paper ${id}`;
const paper = (id: string, over: Partial<VaultDocument> = {}) =>
  doc(id, { size: contentOf(id).length, addedAt: ++clock, ...over });

/** Behaves like Drive at its worst: an upload that is cut off leaves half a file under the real name. */
function memoryCloud() {
  const files = new Map<string, string>();
  const log: string[] = [];
  let working = Infinity;
  let beforeEachStep: (step: string) => void = () => {};

  let isRefused: (step: string) => boolean = () => false;

  const step = async (name: string) => {
    await Promise.resolve();
    beforeEachStep(name);
    if (isRefused(name)) throw new SyncError('other');
    if (working <= 0) throw new SyncError('offline');
    working -= 1;
  };
  const connect = (phoneFiles: Map<string, string>): Cloud => ({
    async list() {
      await step('list');
      return [...files.keys()];
    },
    async read(name) {
      await step(`read ${name}`);
      const text = files.get(name);
      if (text === undefined) throw new SyncError('other');
      return text;
    },
    async write(name, text) {
      await step(`write ${name}`);
      log.push(`write ${name}`);
      files.set(name, text);
    },
    async remove(name) {
      await step(`remove ${name}`);
      log.push(`remove ${name}`);
      files.delete(name);
    },
    async upload(name, { file }) {
      const content = phoneFiles.get(file);
      if (content === undefined) throw new SyncError('other');
      log.push(`upload ${name}`);
      files.set(name, content.slice(0, 5));
      await step(`upload ${name}`);
      files.set(name, content);
    },
    async download(name, { file, size }) {
      await step(`download ${name}`);
      log.push(`download ${name}`);
      const content = files.get(name);
      if (content?.length !== size) throw new SyncError('other');
      phoneFiles.set(file, content);
    },
  });
  return {
    files,
    log,
    connect,
    failAfter: (steps: number) => (working = steps),
    before: (callback: (step: string) => void) => (beforeEachStep = callback),
    /** Lets single requests go wrong while the others work, as a server does on a bad day. */
    refuse: (which: (step: string) => boolean) => (isRefused = which),
    /** The file that goes with a paper's record, as a new phone would find it. */
    paperOf(id: string) {
      const item = readNames([...files.keys()]).items.get(`document.${id}`);
      return item?.paper && files.get(item.paper);
    },
    names: (start: string) => [...files.keys()].filter((name) => name.startsWith(start)),
  };
}

type MemoryCloud = ReturnType<typeof memoryCloud>;

function newPhone(cloud: MemoryCloud, folders?: Folder[], documents: VaultDocument[] = []) {
  const files = new Map(documents.map((d) => [d.file, contentOf(d.id)]));
  const store = configureStore({
    reducer: rootReducer,
    preloadedState: folders && stateWith(folders, documents),
    middleware: (defaults) =>
      defaults({ immutableCheck: false, serializableCheck: false }).concat(noteChanges(() => ++clock)),
  });
  const phone: Phone = {
    state() {
      const { vault, sync } = store.getState();
      return { vault, versions: sync.versions, erasedAt: sync.erasedAt };
    },
    receive(items) {
      const { vault, sync } = store.getState();
      store.dispatch(vaultSynced(mergeItems(vault, sync.versions, items, ++clock)));
    },
    hasPaper: ({ file, size }) => files.get(file)?.length === size,
    firstPage: async ({ id }) => `pages/${id}.jpg`,
  };
  const connection = cloud.connect(files);
  return {
    files,
    dispatch: store.dispatch,
    vault: () => store.getState().vault,
    names: () => store.getState().vault.documents.map((d) => d.name).sort(),
    folderNames: () => store.getState().vault.folders.map((f) => f.name).sort(),
    add(document: VaultDocument) {
      files.set(document.file, contentOf(document.id));
      store.dispatch(documentsAdded([document]));
    },
    sync: (onProgress: (done: number, total: number) => void = () => {}, signal?: AbortSignal) =>
      syncOnce(connection, phone, onProgress, signal),
  };
}

test('papers from before there was sync go up, and come down on a new phone', async () => {
  const cloud = memoryCloud();
  const old = newPhone(cloud, [folder('a', { name: 'Car', createdAt: 5 })], [paper('1'), paper('2')]);
  expect(await old.sync()).toEqual({ failed: 0 });

  const fresh = newPhone(cloud);
  expect(await fresh.sync()).toEqual({ failed: 0 });
  expect(fresh.names()).toEqual(['1', '2']);
  expect(fresh.folderNames()).toContain('Car');
  expect(fresh.files.get('files/1.pdf')).toBe(contentOf('1'));
  expect(fresh.vault().documents[0]).toMatchObject({ page: 'pages/1.jpg', openedAt: null });
});

test('the starter folders are not sent until someone changes them', async () => {
  const cloud = memoryCloud();
  const phone = newPhone(cloud);
  await phone.sync();
  expect(cloud.files.size).toBe(0);

  const other = newPhone(cloud);
  phone.dispatch(folderEdited({ id: 'invoices', name: 'Bills', color: 'sky' }));
  phone.dispatch(folderRemoved({ id: 'receipts' }));
  await phone.sync();
  await other.sync();
  expect(other.folderNames()).toEqual(['Bills', 'Insurance', 'Warranties']);
});

test('changes made on one phone show up on the other', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  one.dispatch(folderAdded(folder('car', { name: 'Car', createdAt: 9 })));
  ['1', '2', '3'].forEach((id) => one.add(paper(id, { folderId: 'invoices' })));
  await one.sync();
  await two.sync();

  two.dispatch(documentRenamed({ id: '1', name: 'Bill' }));
  two.dispatch(detailsRead({ id: '2', details: { kind: 'other', lines: { total: { value: '₹5', sure: true } } } }));
  two.dispatch(documentMoved({ id: '2', folderId: 'car' }));
  two.dispatch(documentRemoved('3'));
  await two.sync();
  await one.sync();
  expect(one.vault()).toMatchObject({
    documents: [
      { id: '1', name: 'Bill', folderId: 'invoices' },
      { id: '2', folderId: 'car', details: { kind: 'other', lines: { total: { value: '₹5', sure: true } } } },
    ],
  });
  // One record for each paper and folder, a deletion, and two papers. Nothing old is left lying around.
  expect([...cloud.files.keys()].map((name) => name.split('.')[0]).sort()).toEqual([
    'document',
    'document',
    'document',
    'folder',
    'paper',
    'paper',
  ]);
});

test('a second sync with nothing new changes nothing', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  one.add(paper('1', { folderId: 'invoices' }));
  one.dispatch(folderRemoved({ id: 'receipts' }));
  await one.sync();
  await two.sync();
  cloud.log.length = 0;
  await one.sync();
  await two.sync();
  expect(cloud.log).toEqual([]);
});

test('the change that was made last wins, not the one that was sent last', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  one.add(paper('1', { folderId: 'invoices' }));
  await one.sync();
  await two.sync();
  one.dispatch(documentRenamed({ id: '1', name: 'Earlier' }));
  two.dispatch(documentRenamed({ id: '1', name: 'Later' }));
  await two.sync();
  await one.sync();
  await two.sync();
  expect([one.names(), two.names()]).toEqual([['Later'], ['Later']]);
});

test('a paper changed after it was deleted elsewhere comes back whole', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  one.add(paper('1', { folderId: 'invoices' }));
  await one.sync();
  await two.sync();
  one.dispatch(documentRemoved('1'));
  one.files.clear();
  two.dispatch(documentRenamed({ id: '1', name: 'Still needed' }));
  await one.sync();
  await two.sync();
  await one.sync();
  expect(one.names()).toEqual(['Still needed']);
  expect(one.files.get('files/1.pdf')).toBe(contentOf('1'));
});

test('a folder deleted on one phone comes back when another put a paper in it', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  one.dispatch(folderAdded(folder('car', { name: 'Car', createdAt: 9 })));
  await one.sync();
  await two.sync();
  two.add(paper('1', { folderId: 'car' }));
  one.dispatch(folderRemoved({ id: 'car' }));
  await one.sync();
  await two.sync();
  await one.sync();
  for (const phone of [one, two]) {
    expect(phone.names()).toEqual(['1']);
    expect(phone.folderNames()).toContain('Car');
  }
});

test('an upload that is cut off is never taken for a whole paper, and is finished later', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  one.add(paper('1', { folderId: 'invoices' }));
  cloud.failAfter(1);
  await expect(one.sync()).rejects.toMatchObject({ problem: 'offline' });
  expect([...cloud.files.values()]).toEqual(['the p']);

  cloud.failAfter(Infinity);
  await two.sync();
  expect(two.names()).toEqual([]);
  await one.sync();
  await two.sync();
  expect(two.files.get('files/1.pdf')).toBe(contentOf('1'));
  expect(cloud.names('paper')).toHaveLength(1);
});

test('a paper deleted before its upload was listed leaves nothing in the cloud', async () => {
  const cloud = memoryCloud();
  const one = newPhone(cloud);
  one.add(paper('1', { folderId: 'invoices' }));
  cloud.failAfter(2);
  await expect(one.sync()).rejects.toMatchObject({ problem: 'offline' });
  expect(cloud.names('paper')).toHaveLength(1);

  one.dispatch(documentRemoved('1'));
  cloud.failAfter(Infinity);
  await one.sync();
  expect(cloud.names('paper')).toEqual([]);
});

test('an upload that no phone listed for a day is removed, but not one that may be under way', async () => {
  const now = Date.now();
  const cloud = memoryCloud();
  const time = jest.spyOn(Date, 'now');
  for (const [id, hoursAgo] of [['old', 25], ['recent', 23]] as const) {
    time.mockReturnValue(now - hoursAgo * 3_600_000);
    cloud.files.set(paperName(id, newUpload(), 'files/x.pdf'), 'half');
  }
  time.mockReturnValue(now);
  await newPhone(cloud).sync();
  expect(cloud.names('paper').map((name) => name.split('.')[1])).toEqual(['recent']);
  time.mockRestore();
});

test('deleting everything everywhere includes uploads that were never listed', async () => {
  const cloud = memoryCloud();
  const one = newPhone(cloud);
  cloud.files.set(paperName('stray', newUpload(), 'files/x.pdf'), 'half');
  one.dispatch(vaultCleared());
  one.dispatch(everythingErased({ at: Date.now() + 1, versions: {} }));
  await one.sync();
  expect(cloud.names('paper')).toEqual([]);
});

test('when the copy in the cloud is gone, papers stay and go up again', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  one.add(paper('1', { folderId: 'invoices' }));
  await one.sync();
  await two.sync();
  cloud.files.clear();
  await two.sync();
  await one.sync();
  expect([one.names(), two.names()]).toEqual([['1'], ['1']]);
  expect(cloud.paperOf('1')).toBe(contentOf('1'));
});

test('a paper whose file alone is gone from the cloud is sent again', async () => {
  const cloud = memoryCloud();
  const one = newPhone(cloud);
  one.add(paper('1', { folderId: 'invoices' }));
  await one.sync();
  cloud.files.delete(cloud.names('paper')[0]);
  const two = newPhone(cloud);
  expect(await two.sync()).toEqual({ failed: 1 });
  await one.sync();
  expect(await two.sync()).toEqual({ failed: 0 });
  expect(two.names()).toEqual(['1']);
});

test('a lost paper that is cut off while it is sent again is not taken for a whole one', async () => {
  const cloud = memoryCloud();
  const one = newPhone(cloud);
  one.add(paper('1', { folderId: 'invoices' }));
  await one.sync();
  cloud.files.delete(cloud.names('paper')[0]);
  cloud.failAfter(1);
  await expect(one.sync()).rejects.toMatchObject({ problem: 'offline' });
  cloud.failAfter(Infinity);
  await one.sync();
  expect(cloud.paperOf('1')).toBe(contentOf('1'));
});

test('a phone that lost its records gets everything back and deletes nothing elsewhere', async () => {
  const cloud = memoryCloud();
  const one = newPhone(cloud);
  ['1', '2'].forEach((id) => one.add(paper(id, { folderId: 'invoices' })));
  await one.sync();
  const before = [...cloud.files.keys()];

  const lost = newPhone(cloud);
  lost.files.set('files/1.pdf', contentOf('1'));
  cloud.log.length = 0;
  await lost.sync();
  expect(lost.names()).toEqual(['1', '2']);
  expect([...cloud.files.keys()]).toEqual(before);
  // The file that is still there is not fetched again.
  expect(cloud.log).toEqual([expect.stringMatching(/^download paper\.2\./)]);
});

test('what is changed during a sync stays, and is sent by the next one', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  ['1', '2'].forEach((id) => one.add(paper(id, { folderId: 'invoices' })));
  await one.sync();
  await two.sync();
  one.dispatch(documentRenamed({ id: '1', name: 'From one' }));
  one.dispatch(documentRenamed({ id: '2', name: 'From one' }));
  await one.sync();

  let changed = false;
  cloud.before((step) => {
    if (changed || !step.startsWith('read')) return;
    changed = true;
    two.dispatch(documentRenamed({ id: '1', name: 'During' }));
    two.dispatch(documentRemoved('2'));
  });
  await two.sync();
  expect(changed).toBe(true);
  expect(two.names()).toEqual(['During']);
  await two.sync();
  await one.sync();
  expect(one.names()).toEqual(['During']);
});

test('deleting everything everywhere includes papers this phone never saw', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  one.add(paper('1', { folderId: 'invoices' }));
  await one.sync();
  two.dispatch(folderEdited({ id: 'invoices', name: 'Bills', color: 'sky' }));
  two.add(paper('unseen', { folderId: 'invoices' }));
  await two.sync();

  one.dispatch(vaultCleared());
  const at = ++clock;
  const versions = Object.fromEntries(
    one.vault().folders.map((f) => [`folder.${f.id}`, { stamp: `${at}-e` }])
  );
  one.dispatch(everythingErased({ at, versions }));
  await one.sync();
  await two.sync();
  for (const phone of [one, two]) {
    expect(phone.names()).toEqual([]);
    expect(phone.folderNames()).toEqual(['Insurance', 'Invoices', 'Receipts', 'Warranties']);
  }
  expect(cloud.names('paper')).toEqual([]);
});

test('one paper that cannot be read does not stop the others', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  ['1', '2'].forEach((id) => one.add(paper(id, { folderId: 'invoices' })));
  await one.sync();
  cloud.files.set(cloud.names('document.1.')[0], '{"id":"1"');
  expect(await two.sync()).toEqual({ failed: 1 });
  expect(two.names()).toEqual(['2']);
});

test('a folder that could not be read this time keeps its name on every phone', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  one.dispatch(folderAdded(folder('trip', { name: 'Trip', createdAt: ++clock })));
  one.add(paper('1', { folderId: 'trip' }));
  await one.sync();
  one.dispatch(folderEdited({ id: 'trip', name: 'Spain', color: 'sky' }));
  await one.sync();

  cloud.refuse((step) => step.startsWith('read folder.trip'));
  expect(await two.sync()).toEqual({ failed: 1 });
  expect(two.names()).toEqual(['1']);
  cloud.refuse(() => false);
  for (const phone of [two, one]) expect(await phone.sync()).toEqual({ failed: 0 });
  for (const phone of [two, one]) expect(phone.folderNames()).toContain('Spain');
});

test('a sync that is stopped takes in and sends nothing more', async () => {
  const cloud = memoryCloud();
  const [one, two] = [newPhone(cloud), newPhone(cloud)];
  ['1', '2', '3', '4', '5'].forEach((id) => one.add(paper(id, { folderId: 'invoices' })));
  await one.sync();
  two.add(paper('mine', { folderId: 'invoices' }));
  cloud.log.length = 0;
  const stopper = new AbortController();
  cloud.before((step) => {
    if (step.startsWith('download')) stopper.abort();
  });
  await expect(two.sync(undefined, stopper.signal)).rejects.toThrow('stopped');
  expect(two.names()).toEqual(['mine']);
  expect(cloud.log.filter((entry) => !entry.startsWith('download'))).toEqual([]);
});

test('progress counts up to the number of things to do', async () => {
  const cloud = memoryCloud();
  const one = newPhone(cloud);
  ['1', '2', '3', '4'].forEach((id) => one.add(paper(id, { folderId: 'invoices' })));
  const seen: [number, number][] = [];
  await one.sync((done, total) => seen.push([done, total]));
  expect(seen).toEqual([[0, 4], [1, 4], [2, 4], [3, 4], [4, 4]]);
});

test('phones that change, sync and fail at random end up with the same papers', async () => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const random = seeded(seed);
    const pick = <T,>(list: T[]): T | undefined => list[Math.floor(random() * list.length)];
    const cloud = memoryCloud();
    const phones = [newPhone(cloud), newPhone(cloud)];
    let next = 0;
    /** What each folder and paper was called on the phone that changed it last. */
    const given = new Map<string, string>();
    const deleted = new Set<string>();
    const namesOn = ({ folders, documents }: VaultState) =>
      new Map([...folders, ...documents].map((item) => [item.id, item]));

    for (let turn = 0; turn < 40; turn += 1) {
      // Someone gets a new phone, which knows none of the folders yet.
      if (turn % 12 === 11) phones.push(newPhone(cloud));
      const phone = pick(phones)!;
      const { folders, documents } = phone.vault();
      const [target, home] = [pick(documents), pick(folders)];
      const act = random();
      if (act < 0.2 && home) phone.add(paper(`d${++next}`, { folderId: home.id }));
      else if (act < 0.3 && target) phone.dispatch(documentRenamed({ id: target.id, name: `n${++next}` }));
      else if (act < 0.4 && target && home) phone.dispatch(documentMoved({ id: target.id, folderId: home.id }));
      else if (act < 0.47 && target) phone.dispatch(documentRemoved(target.id));
      else if (act < 0.53) phone.dispatch(folderAdded(folder(`f${++next}`, { createdAt: ++clock })));
      else if (act < 0.58 && home) phone.dispatch(folderEdited({ id: home.id, name: `n${++next}`, color: 'sky' }));
      else if (act < 0.63 && home && folders.length > 1) {
        const moveTo = random() < 0.5 ? pick(folders.filter((f) => f.id !== home.id))?.id : undefined;
        phone.dispatch(folderRemoved({ id: home.id, moveTo }));
      } else if (act < 0.65) cloud.files.clear();
      else {
        cloud.failAfter(random() < 0.4 ? Math.floor(random() * 12) : Infinity);
        const badDay = random() < 0.3;
        cloud.refuse(() => badDay && random() < 0.3);
        // Two phones at the same time, as happens in one household.
        await Promise.allSettled([phone.sync(), pick(phones.filter((p) => p !== phone))!.sync()]);
        continue;
      }
      const [before, after] = [namesOn({ folders, documents }), namesOn(phone.vault())];
      for (const [id, item] of after) if (item !== before.get(id)) given.set(id, item.name);
      for (const id of before.keys()) if (!after.has(id)) deleted.add(id);
    }

    cloud.failAfter(Infinity);
    cloud.refuse(() => false);
    for (let round = 0; round < 4; round += 1) for (const phone of phones) await phone.sync();

    const [first, ...others] = phones.map((phone) => ({
      folders: phone.vault().folders.map((f) => `${f.id} ${f.name} ${f.color}`).sort(),
      documents: phone.vault().documents.map((d) => `${d.id} ${d.name} ${d.folderId}`).sort(),
    }));
    others.forEach((other) => expect({ seed, ...other }).toEqual({ seed, ...first }));
    for (const phone of phones) {
      const { folders, documents } = phone.vault();
      const known = new Set(folders.map((f) => f.id));
      expect(documents.filter((d) => !known.has(d.folderId))).toEqual([]);
      expect(documents.filter((d) => phone.files.get(d.file) !== contentOf(d.id))).toEqual([]);
    }
    const { folders, documents } = phones[0].vault();
    const names = namesOn({ folders, documents });
    for (const [id, name] of given) {
      if (!deleted.has(id)) expect([seed, id, names.get(id)?.name]).toEqual([seed, id, name]);
    }
    expect([seed, cloud.names('paper').length]).toEqual([seed, documents.length]);
    for (const { id } of documents) {
      expect([seed, cloud.paperOf(id)]).toEqual([seed, contentOf(id)]);
    }
  }
});

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}
