import type { SyncProblem } from '@/store/sync-status-slice';
import type { VaultDocument } from '@/store/types';
import type { VaultState } from '@/store/vault-slice';

import type { Incoming } from './merge';
import { newUpload, paperName, readNames, recordName, startOf, type CloudItem } from './names';
import { readDocument, readFolder, writeRecord, type DocumentRecord } from './records';
import { allVersions, isNewer, newStamp, timeOf, versionOf, type Version, type Versions } from './versions';

export class SyncError extends Error {
  constructor(
    readonly problem: SyncProblem,
    cause?: unknown
  ) {
    super(`Sync: ${problem}`, { cause });
  }
}

class SyncStopped extends Error {
  constructor() {
    super('Sync: stopped');
  }
}

export type Cloud = {
  list(): Promise<string[]>;
  read(name: string): Promise<string>;
  write(name: string, text: string): Promise<void>;
  /** Fine when it is not there. */
  remove(name: string): Promise<void>;
  /** May leave half a file behind when it fails. */
  upload(name: string, document: Pick<VaultDocument, 'file' | 'mimeType'>): Promise<void>;
  /** Leaves the whole file on the phone, or nothing when it fails or is stopped. */
  download(
    name: string,
    document: Pick<VaultDocument, 'id' | 'file' | 'size'>,
    signal?: AbortSignal
  ): Promise<void>;
};

export type Phone = {
  state(): { vault: VaultState; versions: Versions; erasedAt: number };
  receive(items: Incoming[]): void;
  hasPaper(document: Pick<VaultDocument, 'file' | 'size'>): boolean;
  firstPage(document: DocumentRecord): Promise<string | null>;
};

/** Papers are small, and most of the time goes into waiting for answers. */
const AT_ONCE = 3;
/** No upload takes this long. One that is not listed by then was cut off. */
const UPLOAD_ENDS_WITHIN = 24 * 60 * 60 * 1000;

const isFolder = (key: string) => key.startsWith('folder.');
const idOf = (key: string) => key.slice(key.indexOf('.') + 1);

/**
 * Makes the phone and the cloud the same. Can stop at any point: a paper is listed only after its
 * file is whole, on both sides, so the next sync carries on from there.
 */
export async function syncOnce(
  cloud: Cloud,
  phone: Phone,
  onProgress: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<{ failed: number }> {
  const { items, unlisted } = readNames(await cloud.list());
  const { vault, versions, erasedAt } = phone.state();
  const known = allVersions(vault, versions);

  const arriving: [string, CloudItem][] = [];
  const erased: [string, CloudItem][] = [];
  for (const [key, item] of items) {
    if (!isNewer(item.stamp, known[key]?.stamp)) continue;
    if (item.deleted) {
      if (known[key]) arriving.push([key, item]);
    } else {
      (timeOf(item.stamp) <= erasedAt ? erased : arriving).push([key, item]);
    }
  }
  const live = arriving.filter(([, item]) => !item.deleted);
  const deleted = arriving.filter(([, item]) => item.deleted).map(asDeletion);

  const stopIfAsked = () => {
    if (signal?.aborted) throw new SyncStopped();
  };
  const receive = (incoming: Incoming[]) => {
    stopIfAsked();
    phone.receive(incoming);
  };

  let done = 0;
  let total = live.length + erased.length + leaving().length;
  let failed = 0;
  onProgress(done, total);

  /** One thing that goes wrong by itself does not hold up the rest. */
  async function forEach<T>(list: T[], work: (item: T) => Promise<void>) {
    await inParallel(list, async (item) => {
      stopIfAsked();
      try {
        await work(item);
      } catch (error) {
        if (error instanceof SyncError && error.problem !== 'other') throw error;
        if (error instanceof SyncStopped) throw error;
        failed += 1;
      }
      stopIfAsked();
      done += 1;
      onProgress(done, total);
    });
  }

  await forEach(live.filter(([key]) => isFolder(key)), async ([key, { name, stamp }]) => {
    receive([{ key, stamp, folder: readFolder(await cloud.read(name), idOf(key)) }]);
  });
  receive(deleted.filter(({ key }) => !isFolder(key)));
  await forEach(live.filter(([key]) => !isFolder(key)), async ([key, { name, stamp, paper }]) => {
    const document = readDocument(await cloud.read(name), idOf(key));
    if (!phone.hasPaper(document)) {
      // Not there yet, or lost. A phone that has it will send it.
      if (!paper) throw new SyncError('other');
      await cloud.download(paper, document, signal);
      stopIfAsked();
    }
    receive([{ key, stamp, document, page: await phone.firstPage(document) }]);
  });
  // A paper that did not arrive may still be in one of these folders here.
  if (failed === 0) receive(deleted.filter(({ key }) => isFolder(key)));

  const toSend = leaving();
  total = done + erased.length + toSend.length;
  await forEach(toSend.filter(([key, version]) => isFolder(key) && !version.deleted), send);
  await forEach(toSend.filter(([key]) => !isFolder(key)), send);
  await forEach(toSend.filter(([key, version]) => isFolder(key) && version.deleted), send);
  await forEach(erased, ([key, item]) =>
    sendDeletion(key, { stamp: newStamp(erasedAt, item.stamp), deleted: true })
  );

  // Left behind by a sync that stopped between writing something new and removing the old.
  const handled = new Set([...toSend, ...erased].map(([key]) => key));
  const leftovers = [...items].flatMap(([key, item]) => (handled.has(key) ? [] : item.leftovers));
  const cutOffBefore = Math.max(erasedAt, Date.now() - UPLOAD_ENDS_WITHIN);
  const cutOff = unlisted
    .filter(({ key, upload }) => known[key]?.deleted || startOf(upload) <= cutOffBefore)
    .map(({ name }) => name);
  await inParallel([...leftovers, ...cutOff], (name) => cloud.remove(name));
  return { failed };

  /** What the cloud does not have yet, or has an older version of. */
  function leaving(): [string, Version][] {
    const now = phone.state();
    return Object.entries(allVersions(now.vault, now.versions)).filter(([key, version]) => {
      const item = items.get(key);
      if (version.deleted) {
        // Only starter folders are on other phones without having been in the cloud.
        return item ? !item.deleted && isNewer(version.stamp, item.stamp) : isFolder(key);
      }
      // Starter folders that nobody changed are on every phone already.
      if (isFolder(key) && timeOf(version.stamp) === 0) return false;
      if (!item || isNewer(version.stamp, item.stamp)) return true;
      return item.stamp === version.stamp && !isFolder(key) && !item.paper;
    });
  }

  async function send([key, version]: [string, Version]) {
    const { vault: latest, versions: noted } = phone.state();
    // Changed again in the meantime. That change starts a sync of its own.
    if (versionOf(latest, noted, key)?.stamp !== version.stamp) return;
    if (version.deleted) return sendDeletion(key, version);

    const item = items.get(key);
    const document = isFolder(key) ? undefined : latest.documents.find((d) => d.id === idOf(key));
    let upload = item?.paper && item.upload;
    if (document && !upload) {
      upload = newUpload();
      await cloud.upload(paperName(document.id, upload, document.file), document);
      stopIfAsked();
    }
    await cloud.write(recordName(key, version, upload), writeRecord(latest, key));
    await removeReplaced(item);
  }

  async function sendDeletion(key: string, version: Version) {
    const item = items.get(key);
    await cloud.write(recordName(key, version), '{}');
    await removeReplaced(item);
    if (item?.paper) await cloud.remove(item.paper);
  }

  async function removeReplaced(item: CloudItem | undefined) {
    for (const name of item ? [item.name, ...item.leftovers] : []) await cloud.remove(name);
  }
}

const asDeletion = ([key, { stamp }]: [string, CloudItem]) => ({ key, stamp, deleted: true as const });

/** Stops handing out work after the first failure, and waits for what is under way. */
async function inParallel<T>(list: T[], work: (item: T) => Promise<void>) {
  const waiting = [...list];
  const worker = async () => {
    while (waiting.length > 0) {
      try {
        await work(waiting.shift()!);
      } catch (error) {
        waiting.length = 0;
        throw error;
      }
    }
  };
  const results = await Promise.allSettled(Array.from({ length: AT_ONCE }, worker));
  const failure = results.find((result) => result.status === 'rejected');
  if (failure) throw failure.reason;
}
