import type { Folder, VaultDocument } from '@/store/types';
import type { VaultState } from '@/store/vault-slice';

export type ItemKey = `folder.${string}` | `document.${string}`;
/** `stamp` is when the item last changed, in milliseconds, and a few characters no other change has. */
export type Version = { stamp: string; deleted?: true };
/** By item key. Deleted items stay in it, so that other phones can be told. */
export type Versions = Record<string, Version>;

export const folderKey = (id: string): ItemKey => `folder.${id}`;
export const documentKey = (id: string): ItemKey => `document.${id}`;

/** Always later than `after`, so a change wins over what it changed even when this phone's clock is behind. */
export function newStamp(now: number, after?: string) {
  const time = after === undefined ? now : Math.max(now, timeOf(after) + 1);
  return `${time}-${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}`;
}

export const timeOf = (stamp: string) => Number(stamp.split('-', 1)[0]);

export function isNewer(stamp: string, than: string | undefined) {
  if (than === undefined) return true;
  const difference = timeOf(stamp) - timeOf(than);
  return difference === 0 ? stamp > than : difference > 0;
}

/** Items nobody changed since there is sync have no version noted. They count from when they were made. */
export function versionOf({ folders, documents }: VaultState, versions: Versions, key: string) {
  if (versions[key]) return versions[key];
  const folder = folders.find((f) => folderKey(f.id) === key);
  if (folder) return unchanged(folder.createdAt);
  const document = documents.find((d) => documentKey(d.id) === key);
  return document && unchanged(document.addedAt);
}

/** The versions of everything in the vault, and of everything that was deleted from it. */
export function allVersions({ folders, documents }: VaultState, versions: Versions): Versions {
  return {
    ...Object.fromEntries(folders.map((f) => [folderKey(f.id), unchanged(f.createdAt)])),
    ...Object.fromEntries(documents.map((d) => [documentKey(d.id), unchanged(d.addedAt)])),
    ...versions,
  };
}

const unchanged = (since: number): Version => ({ stamp: `${since}-` });

/** What other phones have to know about. How a folder is sorted and what was opened stays here. */
export function changedKeys(before: VaultState, after: VaultState) {
  return [
    ...changed(before.folders, after.folders, folderKey, sameFolder),
    ...changed(before.documents, after.documents, documentKey, sameDocument),
  ];
}

const sameFolder = (a: Folder, b: Folder) => a.name === b.name && a.color === b.color;
/** Nothing else about a paper can be changed. */
const sameDocument = (a: VaultDocument, b: VaultDocument) =>
  a.name === b.name &&
  a.folderId === b.folderId &&
  (a.details === b.details || JSON.stringify(a.details) === JSON.stringify(b.details));

function changed<T extends { id: string }>(
  before: T[],
  after: T[],
  keyOf: (id: string) => ItemKey,
  same: (a: T, b: T) => boolean
) {
  if (before === after) return [];
  const old = new Map(before.map((item) => [item.id, item]));
  const keys: { key: ItemKey; deleted: boolean }[] = [];
  for (const item of after) {
    const previous = old.get(item.id);
    old.delete(item.id);
    if (!previous || !same(previous, item)) keys.push({ key: keyOf(item.id), deleted: false });
  }
  for (const id of old.keys()) keys.push({ key: keyOf(id), deleted: true });
  return keys;
}
