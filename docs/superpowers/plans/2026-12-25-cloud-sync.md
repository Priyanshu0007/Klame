# Cloud Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep folders and papers in the person's own iCloud (iPhone) or Google Drive (Android), the same on all their phones.

**Architecture:** The store notes a version for every folder and paper that changes. `syncOnce` compares those versions with the file names in the cloud, takes what is newer there and sends what is newer here. It only knows two small interfaces, `Cloud` and `Phone`, so tests run several phones against a cloud in memory.

**Tech Stack:** Expo SDK 58, Redux Toolkit, MMKV, expo-file-system, react-native-cloud-storage 3.3.0, play-services-auth 22.0.0 (`AuthorizationClient`), Expo Modules API.

**Spec:** `docs/superpowers/specs/2026-12-25-cloud-sync-design.md`

## Global Constraints

- Read `https://docs.expo.dev/versions/v58.0.0/` for any Expo API before using it.
- No commit carries a Claude co-author line.
- `ios/` and `android/` are generated and not committed.
- Google scope: `https://www.googleapis.com/auth/drive.appdata` and nothing else. Library scope: `CloudStorageScope.AppData`.
- Turning sync off never revokes Google's permission.
- Colours, type, spacing and motion come only from `src/theme`.
- Kebab-case file names. Tests sit beside the code they cover.
- The store saves `on`, `account`, `versions`, `erasedAt` and `syncedAt`. Progress stays in memory.

## Review Focus

- The connection drops halfway through an upload: no phone may ever see that paper as complete, and the next sync finishes it (Task 3).
- The cloud copy is wiped while sync is on: every paper stays on the phone and goes up again (Task 3).
- A phone that lost its records, or is new, syncs: it gets everything and deletes nothing elsewhere (Task 3).
- A paper is renamed or deleted on this phone while a sync is running: the change stays (Task 3).
- Another account is signed in later: sync turns off before any file moves (Task 5).

## File Structure

```
modules/cloud-access/                Android: Google's permission. iOS: account, and what is still to be sent
src/sync/versions.ts                 versions of folders and papers, and what changed
src/sync/names.ts                    file names in the cloud, and back
src/sync/records.ts                  what a record file says, and checking it
src/sync/merge.ts                    puts what came from the cloud into the vault
src/sync/sync-once.ts                one exchange between a Phone and a Cloud
src/sync/cloud.ts                    the Cloud on iCloud and Google Drive
src/sync/account.ts                  turning on, and checking it is still the same account
src/sync/index.ts                    when to sync
src/store/sync-slice.ts              saved: on, account, versions, erasedAt, syncedAt
src/store/sync-status-slice.ts       in memory: what sync is doing
src/store/note-changes.ts            middleware that gives changed items a new version
src/screens/settings/sync-card.tsx   the switch and the status
src/screens/settings/clear-card.tsx  "Delete everything", moved out of index.tsx
```

---

### Task 1: Versions in the store

**Files:** Create `src/sync/versions.ts`, `src/store/sync-slice.ts`, `src/store/sync-status-slice.ts`, `src/store/note-changes.ts`, tests beside them. Modify `src/store/root.ts`, `persistence.ts`, `index.ts`, `vault-slice.ts`, `persistence.test.ts`.

**Produces:**

```ts
// versions.ts
type ItemKey = `folder.${string}` | `document.${string}`;
type Version = { stamp: string; deleted?: true };          // stamp: "<ms>-<random>"
type Versions = Record<string, Version>;
newStamp(now: number, after?: string): string;             // later than `after`, even if the clock is behind
timeOf(stamp: string): number;
isNewer(stamp: string, than: string | undefined): boolean;
versionOf(vault, versions, key): Version | undefined;      // items from before sync: `${createdAt|addedAt}-`
changedKeys(before: VaultState, after: VaultState): { key: ItemKey; deleted: boolean }[];
// sync-slice.ts
type SyncState = { on: boolean; account: string | null; versions: Versions; erasedAt: number; syncedAt: number | null };
actions: syncTurnedOn(account), syncTurnedOff(), itemsChanged(Versions), everythingErased({ at, versions }), syncFinished(at), syncForgotten()
// vault-slice.ts
action: vaultSynced({ folders, documents, versions })      // handled by both slices
```

- [ ] Test `newStamp`: `newStamp(5, '9-ab')` has time 10. `isNewer('10-a', '9-z')`, `isNewer('9-b', '9-a')`, not `isNewer('9-a', '9-a')`.
- [ ] Test `changedKeys`: renaming, moving, adding and deleting are found. `openedAt`, `page` and folder `sort` are not changes.
- [ ] Test the middleware with a real store: a rename notes a version; `folderRemoved` without `moveTo` notes the folder and each paper as deleted; `vaultSynced` notes nothing.
- [ ] Test persistence: `sync` survives saving and loading; data saved before there was sync loads with sync off; a broken `sync` falls back without losing the vault.
- [ ] Implement, run `npm test` and `npm run typecheck`, commit.

### Task 2: What is written in the cloud

**Files:** Create `src/sync/names.ts`, `src/sync/records.ts`, `src/sync/merge.ts`, tests beside them.

**Produces:**

```ts
// names.ts
type CloudItem = { name: string; stamp: string; deleted: boolean; older: string[] };
recordName(key: string, version: Version): string;
paperName(id: string, file: string): string;
readNames(names: string[]): { items: Map<string, CloudItem>; papers: Map<string, string> };
// records.ts
type FolderRecord = Pick<Folder, 'id' | 'name' | 'color' | 'createdAt'>;
type DocumentRecord = Omit<VaultDocument, 'page' | 'openedAt'> & { folder: FolderRecord | null };
writeRecord(vault, key): string;
readFolder(text, id): FolderRecord;  readDocument(text, id): DocumentRecord;   // throw when unreadable
// merge.ts
type Incoming = { key: string; stamp: string } & ({ deleted: true } | { folder: FolderRecord } | { document: DocumentRecord; page: string | null });
mergeItems(vault, versions, incoming: Incoming[], now: number): { folders; documents; versions };
```

- [ ] Test names: every name survives the round trip; the newest version of an item wins and the rest are `older`; unknown names (`Documents`, `.DS_Store`) are ignored.
- [ ] Test records: a paper whose `file` is not `files/<its id>.<letters>` is refused, so a record cannot write elsewhere on the phone. Unknown colours are refused.
- [ ] Test merge: newer wins and older is ignored; `openedAt`, `page` and folder `sort` of this phone stay; a folder deleted elsewhere that still has a paper here comes back with a newer version; folders are ordered by `createdAt` and papers by `addedAt`.
- [ ] Implement, run tests, commit.

### Task 3: One exchange

**Files:** Create `src/sync/sync-once.ts`, `src/sync/sync-once.test.ts`.

**Produces:**

```ts
type SyncProblem = 'offline' | 'cloudFull' | 'phoneFull' | 'signIn' | 'other';
class SyncError extends Error { problem: SyncProblem }
type Cloud = {
  list(): Promise<string[]>;
  read(name: string): Promise<string>;
  write(name: string, text: string): Promise<void>;
  remove(name: string): Promise<void>;                               // fine when it is not there
  upload(name: string, document: { file: string; mimeType: string }): Promise<void>;
  download(name: string, document: { id: string; file: string; size: number }): Promise<void>;  // whole or not at all
};
type Phone = {
  state(): { vault: VaultState; versions: Versions; erasedAt: number };
  receive(items: Incoming[]): void;
  hasPaper(document: { file: string; size: number }): boolean;
  firstPage(document: DocumentRecord): Promise<string | null>;
};
syncOnce(cloud, phone, onProgress: (done: number, total: number) => void): Promise<{ failed: number }>;
```

Order: folders in, papers in, deleted folders in (only when every paper came in), folders out, papers out, deletions out, leftovers removed. A paper's file goes up before its record, always when the cloud has no live record of it. `other` skips one item and counts it; every other problem stops the exchange.

- [ ] Test with two phones and a cloud in memory: adding, renaming, moving, deleting on one appears on the other.
- [ ] Test the first four lines of Review Focus, one test each.
- [ ] Test rules 1 and 4, "delete everything everywhere" including papers this phone never saw, and that a second sync with nothing new writes nothing.
- [ ] Test at random: three phones, 200 seeded runs of random changes, syncs and failures. In the end all three have the same folders and papers, and every record in the cloud has its paper.
- [ ] Implement, run tests, commit.

### Task 4: iCloud and Google Drive

**Files:** Create `modules/cloud-access/*`, `src/sync/cloud.ts`, `src/sync/account.ts`. Modify `package.json`, `app.json`, `tsconfig.json`, `src/files/vault-files.ts`.

**Produces:**

```ts
// cloud-access
askForDrive(): Promise<string | null>;                    // Android. Token, or null when the person closed it
getDriveToken(email: string): Promise<string | null>;     // Android. Null when the person has to be asked again
forgetDriveToken(token: string): Promise<void>;           // Android
getICloudAccount(): Promise<string | null>;               // iOS. Null when signed out
getICloudUploads(): Promise<{ waiting: number; full: boolean }>;  // iOS
// cloud.ts
cloudName: 'iCloud' | 'Google Drive';  cloud: Cloud;  connect(account: string): void;
// account.ts
signIn(): Promise<string | null>;  checkAccount(account: string): Promise<'same' | 'changed'>;
```

- [ ] `npx expo install react-native-cloud-storage`, its plugin in `app.json`.
- [ ] Write the module, `cloud.ts` (30 second timeout, library errors to `SyncProblem`) and `account.ts`.
- [ ] Test the mapping of error codes to problems.
- [ ] Build on Android and on the iOS simulator. Expected: both build and start. Commit.

### Task 5: When to sync, and Settings

**Files:** Create `src/sync/index.ts`, `src/screens/settings/sync-card.tsx`, `clear-card.tsx`. Modify `src/store/index.ts`, `src/app/_layout.tsx`, `src/screens/settings/index.tsx`, `README.md`.

**Produces:** `startSync(): () => void`, `syncNow(): Promise<void>`, `turnOnSync(): Promise<'on' | 'cancelled' | SyncProblem>`, `turnOffSync(): void`, `deleteEverything(everywhere: boolean): void`.

- [ ] One sync at a time. A change during a sync starts another after it. Two seconds after a change. When a token is refused, forget it and try once more.
- [ ] Test the last line of Review Focus: with `checkAccount` answering `changed`, sync is off and the cloud was not touched.
- [ ] Settings: the switch, account, status and its action; both ways of deleting everything; "Stored only on this phone" only while that is true.
- [ ] README: what sync does, where data lives, setting up Google and iCloud.
- [ ] Check on the Android emulator: the card in light and dark and with large text, turning on, closing Google's sheet, no connection. Commit.
