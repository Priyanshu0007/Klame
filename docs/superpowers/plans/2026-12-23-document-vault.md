# Document Vault Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the starter app with an on-device vault for invoices and insurance papers.

**Architecture:** Redux Toolkit holds folder, document and settings records, loaded synchronously from MMKV and written back by listener middleware. File bytes and page images live under the document directory by relative path. Expo Router native tabs each hold a native stack, and the stacks share the folder and document routes.

**Tech Stack:** Expo SDK 58, React Native 0.88.2, Reanimated 4.8.1, Worklets 0.14.3, Redux Toolkit 2.16, react-native-mmkv 4.3, @swmansion/react-native-bottom-sheet 1.1.

**Spec:** `docs/superpowers/specs/2026-12-23-document-vault-design.md`

## Global Constraints

- Read `https://docs.expo.dev/versions/v58.0.0/` for any Expo API before using it.
- Pin `react-native-reanimated` to `4.8.1` and `react-native-worklets` to `0.14.3` exactly, and list both in `expo.install.exclude`.
- No commit carries a Claude co-author line.
- iOS and Android. No web. Development build only, not Expo Go.
- Colours, type sizes and spacing come only from `src/theme`.
- Persist relative file names, never absolute URIs: the iOS container path changes between installs.
- Shared tags: `folder-front-<id>`, `folder-name-<id>`, `doc-page-<id>`. Each appears once per screen.
- `SharedTransitionBoundary` wraps stack screens through `screenLayout`, never the tab layout.
- Kebab-case file names. No components inside `src/app`. Tests sit beside the code they cover.

## Review Focus

- Picking the same file twice: both are kept, the second named with a ` 2` suffix (Task 3).
- A password-protected or damaged PDF: imports with a plain tile (Tasks 3 and 4).
- App killed mid-import: no record without a file, and leftover files are swept at launch (Task 3).
- Very long names and large system text: names wrap to two lines and actions stay reachable (Tasks 5 and 6).
- Damaged or older saved data: the app starts with seeds rather than crashing, and the unreadable value is kept under `vault:unreadable` (Task 2).

## File Structure

Follows Expo's recommended layout: `src/app` holds routes only, each route renders a body from `src/screens`, a screen's private parts sit beside it, and tests sit beside the code they cover.

```
modules/pdf-pages/                 PDF page rendering (Swift, Kotlin, TS)
src/app/                           routes only
  _layout.tsx                      providers and native tabs
  (home,recent,search)/_layout.tsx one stack per tab
  (home,recent,search)/document/[id].tsx
  (home)/index.tsx, (home)/folder/[id].tsx
  (recent)/recent.tsx  (search)/search.tsx  (settings)/settings.tsx
src/screens/<name>/                index.tsx plus parts only that screen uses
src/components/                    UI used by two or more screens
src/components/sheets/             bottom sheets used by two or more screens
src/store/                         slices, selectors, persistence
src/files/                         importing, sharing and removing stored files
src/theme/                         colours, type, spacing, motion
src/utils/                         formatting helpers
```

---

### Task 1: Clean slate that proves the native stack

The riskiest assumption is that Reanimated 4.8.1 builds against Expo 58, which pins 4.7.1. Prove it before anything depends on it.

**Files:** Delete all of `src/`, `scripts/`, and starter images not used by `app.json`. Create `src/theme/*`, `src/components/app-text.tsx`, `src/components/screen-boundary.tsx`, both layouts and stub screens. Modify `package.json`, `app.json`.

**Interfaces:**
- Produces: `useColors(): Palette`; `folderColor(name: FolderColor, scheme): { front: string; back: string }`; `type`, `space`, `radius`; `pageTransition: SharedTransition`; `<AppText variant tone>`; `<ScreenBoundary>`.

- [ ] Install `react-native-svg` (folder tab shape), `jest-expo`, `@types/jest`. Bundle static Archivo and Archivo Expanded files with their OFL licence in `assets/fonts`, loaded by the `expo-font` config plugin. Set exact pins and `expo.install.exclude`. Add `test` and `typecheck` scripts.
- [ ] Add the spec's tokens. `pageTransition` is `SharedTransition.duration(480).easing(Easing.bezier(0.32, 0.72, 0, 1)).reduceMotion(ReduceMotion.System)`.
- [ ] Build four native tabs in the order Home, Recent, Settings, Search, with `role="search"` on Search.
- [ ] Add a stub folder card and folder screen joined by `folder-front-<id>`, and an `expo-image` pair joined by `doc-page-<id>`.
- [ ] Run `npx expo run:ios` and `npx expo run:android`. Expected: both build, both pairs animate in both directions, and the iOS back swipe drives the transition.
- [ ] Toggle the `hidden` prop on `NativeTabs` when the document stub opens. Expected: the tab bar hides without remounting the stack or breaking the transition. If it breaks, keep the bar and place the document actions above it.
- [ ] If 4.8.1 does not compile, use 4.7.1 with `reanimated.staticFeatureFlags.ENABLE_SHARED_ELEMENT_TRANSITIONS: true`, rebuild, and tell the user why.
- [ ] Open a Software Mansion sheet containing a `TextInput` on both platforms. Expected: the field stays above the keyboard.
- [ ] Commit `Replace starter app with native tabs and theme`.

### Task 2: Store and persistence

**Files:** Create `src/store/*`. Test: `src/store/__tests__/{vault,selectors,persistence}.test.ts`.

**Interfaces:**
- Produces:
```ts
type FolderColor = 'gold' | 'fern' | 'tomato' | 'sky' | 'lilac' | 'stone';
type SortKey = 'newest' | 'oldest' | 'name' | 'largest';
type Folder = { id: string; name: string; color: FolderColor; createdAt: number; sort?: SortKey };
type VaultDocument = { id: string; folderId: string; name: string; file: string;
  page: string | null; pageCount: number; pageRatio: number; mimeType: string;
  size: number; addedAt: number; openedAt: number | null };
```
- Actions: `folderAdded`, `folderEdited`, `folderSortSet`, `folderRemoved({ id, moveTo?: string })`, `documentsAdded(VaultDocument[])`, `documentRenamed`, `documentMoved`, `documentRemoved`, `documentOpened({ id, at })`, `vaultCleared`, `themeSet`, `defaultSortSet`.
- Selectors: `selectFolderSummaries`, `selectSortedDocuments(state, folderId)`, `selectMonthGroups(state, folderId)`, `selectRecentGroups(state, now)`, `selectSearch(state, query)`, `selectStorageUsed`.
- `loadState(storage): Partial<RootState>`, `saveState(storage, state): void`, key `vault:v1`.

- [ ] Write failing tests, one per rule:
  - `newest` and `oldest` order by `addedAt`; `name` ignores case and puts "Bill 2" before "Bill 10"; `largest` orders by `size`
  - a folder's `sort` overrides `defaultSort`
  - `folderRemoved` with `moveTo` moves its documents; without it, removes them
  - Recent groups on local midnight, uses `openedAt ?? addedAt`, and stops at 50
  - `selectMonthGroups` groups by local month for date sorts and returns one unnamed group otherwise
  - searching `resume` finds `Résumé.pdf`; an empty query returns `[]`
  - `loadState` on invalid JSON returns `{}` and copies the raw value to `vault:unreadable`
  - save then load returns equal state
- [ ] Run `npm test`. Expected: FAIL, modules missing.
- [ ] Implement. Persist with `createListenerMiddleware`, debounced 250 ms, and flush when `AppState` leaves `active`.
- [ ] Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] Commit `Add vault store with MMKV persistence`.

### Task 3: Importing files

**Files:** Create `src/files/*`. Test: `src/files/__tests__/import-documents.test.ts`.

**Interfaces:**
- Consumes: Task 2 types; Task 4 `renderPage`.
- Produces: `pickDocuments(): Promise<DocumentPickerAsset[] | null>`; `importDocuments(assets, folderId, existingNames, deps): Promise<{ added: VaultDocument[]; failed: { name: string; reason: string }[] }>`; `resolveFile(relative: string): string`; `sweepOrphans(state): void`.

- [ ] Write failing tests with injected file and render functions:
  - three assets where the second move throws gives two added and one failed
  - a throwing `renderPage` gives `page: null` and the document is still added
  - importing `Bill.pdf` when `Bill` exists names it `Bill 2`
  - names drop the extension; stored `file` is `files/<id>.<ext>` and never contains `file://`
- [ ] Run `npm test`. Expected: FAIL.
- [ ] Implement. Picker types `application/pdf` and `image/*`, `multiple: true`, `copyToCacheDirectory: true`. Move the cached copy rather than copying it, so space is not used twice. Create each record only after its move succeeds.
- [ ] `sweepOrphans` deletes files with no record. It runs once after launch.
- [ ] Run `npm test`. Expected: PASS. Commit `Import documents from the picker`.

### Task 4: PDF page rendering module

**Files:** Create `modules/pdf-pages` with `npx create-expo-module --local`.

**Interfaces:**
- Produces: `getPageCount(uri: string): Promise<number>`; `renderPage(uri: string, index: number, width: number, destination: string): Promise<{ width: number; height: number }>`. Writes a JPEG at quality 0.85 on white. Throws `ERR_PDF_LOCKED` or `ERR_PDF_UNREADABLE`.

- [ ] Implement with `PDFDocument` on iOS and `PdfRenderer` on Android, both off the main thread.
- [ ] Rebuild both apps. Import a one-page, a multi-page, a rotated, a password-protected and a truncated PDF. Expected: the first three get upright thumbnails, the last two a plain tile, and nothing crashes.
- [ ] Commit `Render PDF pages natively`.

### Task 5: Home and Folder

**Files:** Create `folder-card`, `document-row`, `page-image`, `sheet`, `sheet-row`, `button`, `empty-state`, `icon`; sheets `choose-folder`, `sort`, `folder-editor`, `delete-folder`. Modify `(home)/index.tsx`, `folder/[id].tsx`.

**Interfaces:**
- Produces: `<FolderCard summary onPress onLongPress>`, `<DocumentRow document href showFolder?>`, `<PageImage document width shared>`, `<Sheet open onClose title>`.

- [ ] Build the drawer: overlapping full-width folders 117 points apart in a scroll view, tabs staggered by index, two page images behind each front. On open, folders after the tapped one slide down; on return they slide back.
- [ ] Build Home and the add flow: +, picker, choose folder (with New folder), import. Inside a folder, + imports straight into it. Failures appear in a sheet naming each file.
- [ ] Build Folder with the shared header, rising panel, month headings for date sorts, sort sheet and empty state "No files here yet" with an Add files button.
- [ ] Verify on both platforms: add, sort by all four orders, rename, recolour, delete with move, delete with files. Relaunch and confirm everything is still there.
- [ ] Verify an 80-character name at the largest system text size.
- [ ] Commit `Add folders, sorting and the add flow`.

### Task 6: Document screen

**Files:** Create sheets `document-actions`, `rename-document`. Modify `document/[id].tsx`.

- [ ] Show the first page at `pageRatio` so the frame is its final size before the transition starts. Render further pages lazily into the cache directory at screen width.
- [ ] Dispatch `documentOpened` after the transition ends, so Recent does not reorder underneath it.
- [ ] Share through `expo-sharing`. Add rename, move and delete. Delete goes back first, then removes the file.
- [ ] Add the missing-file state from the spec.
- [ ] Verify transitions from a folder in both directions, including a cancelled iOS back swipe. Commit `Add document screen`.

### Task 7: Recent, Search and Settings

- [ ] Recent: `SectionList` of `DocumentRow` with folder names. Empty state: "Files you open or add show up here."
- [ ] Search: `Stack.SearchBar`, results as `DocumentRow`. No matches: "Nothing matches “<query>”."
- [ ] Settings: theme applied through `Appearance.setColorScheme`, default sort, storage split by folder colour, and clear all data behind a confirmation that names the file count.
- [ ] Verify document transitions from Recent and Search. Commit `Add recent, search and settings`.

### Task 8: Whole-app check

- [ ] Run `npm test`, `npm run typecheck`, `npx expo-doctor`. The only accepted warning is the two excluded packages.
- [ ] On both platforms: light and dark, reduced motion, largest text, screen reader labels on every icon-only button.
- [ ] Import 200 files and scroll the folder. Expected: no blank rows and no dropped transitions.
- [ ] Update `README.md`: what the app does, how to run a development build, and that data stays on the phone.
- [ ] Commit `Document the vault app`.
