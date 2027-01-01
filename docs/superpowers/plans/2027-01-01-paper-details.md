# Paper Details Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Read each saved paper on the phone, show its purchase date, warranty and other details, and remind before the cover ends, on iOS and Android.

**Architecture:** A small native module turns a picture into lines of text with their places. Plain TypeScript rules turn those lines into details, which live in the paper's record and so are saved and synced with it. Everything shown, searched and reminded is worked out from that record.

**Tech Stack:** Expo SDK 58, Expo Modules API, Apple Vision, ML Kit Text Recognition v2 (`com.google.mlkit:text-recognition:16.0.1`, inside the app), Redux Toolkit, `expo-notifications` ~58.1.12, `@expo/ui` date picker (already installed).

**Spec:** `docs/superpowers/specs/2027-01-01-paper-details-design.md`

## Global Constraints

- Read `https://docs.expo.dev/versions/v58.0.0/` for any Expo API before using it.
- No commit carries a Claude co-author line. Work on a new branch, `feature/paper-details`.
- Nothing about a paper leaves the phone, except through the user's own sync. No network calls in this feature.
- iOS 16.4 and later. Every Android version Klame supports. `ios/` and `android/` are generated and not committed.
- A paper is saved whether or not it can be read. Nothing here may delay or fail a save.
- Nothing is guessed: not found is empty, uncertain is "Check this". What the user entered is never replaced by a reading.
- Days are `YYYY-MM-DD` strings, never moments.
- First 5 pages only. One paper at a time.
- Colours, type, spacing and motion come only from `src/theme`. Kebab-case file names. Unit tests sit beside their code.
- Test papers are made up. Real invoices never enter the repository.

## Review Focus

- A paper states several warranties ("1 year on the product, 10 years on the motor"): the shortest is used and says "Check this" (Task 3).
- The user corrects a line, or changes the type, while that paper is still being read: the correction stays (Task 4).
- A paper is deleted while it is read, or one of 30 added files is damaged: no crash, and the rest are still read (Task 5).
- A phone with an older Klame renames a paper: its details stay on phones that have them (Task 4).
- An end date is corrected, or the paper deleted, after its reminder was set: the old reminder never appears (Task 8).

## File Structure

```
modules/text-reader/                     lines of text in a picture, and where they are (Vision, ML Kit)
src/details/types.ts                     PaperKind, PaperDetails, and the lines each kind has
src/details/days.ts                      days and lengths of time
src/details/find-values.ts               dates, amounts and lengths in a piece of text
src/details/rows.ts                      puts lines that are side by side into rows
src/details/labels.ts                    the words that name a kind or a line
src/details/read-details.ts              the rules: pages of lines in, PaperDetails out
src/details/show.ts                      the end of the cover, the one-line summary, what is left to check
src/details/read-pages.ts                draws a paper's pages and recognises them
src/details/reader.ts                    when to read, one paper at a time
src/details/test-paper.ts                made-up papers for tests
src/store/reading-slice.ts               in memory: what is being read, and what the card shows
src/reminders/plan.ts                    which reminders there should be
src/reminders/index.ts                   sets them on the phone, asks for permission, opens papers
src/components/reading-card.tsx          the card above the tab bar
src/screens/document/details-bar.tsx     the bar on the paper
src/screens/document/details-sheet.tsx   the list of lines
src/screens/document/edit-line.tsx       correcting one line
plugins/no-push.js                       leaves out the push entitlement
```

---

### Task 1: Text from a picture

**Files:** Create `modules/text-reader/` with the same layout as `modules/pdf-pages/`: `index.ts`, `expo-module.config.json`, `ios/TextReader.podspec`, `ios/TextReaderModule.swift`, `android/build.gradle`, `android/src/main/AndroidManifest.xml`, `android/src/main/java/expo/modules/textreader/TextReaderModule.kt`. Modify `tsconfig.json` (path), `tests/support/setup.tsx` (mock that finds nothing).

**Produces:**

```ts
/** A line of text. Its place is from 0 to 1 across the upright picture, from the top left. */
export type TextLine = {
  text: string; x: number; y: number; width: number; height: number;
  /** From 0 to 1. */
  confidence: number;
};
readLines(uri: string): Promise<TextLine[]>;   // rejects when the picture cannot be opened
```

- [ ] iOS: `VNRecognizeTextRequest`, `.accurate`, `recognitionLanguages = ["en-US"]`, `usesLanguageCorrection = false` because it changes numbers. Vision measures from the bottom left, so turn `y` around. Pass the picture's EXIF orientation to the request handler.
- [ ] Android: `TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)` with `InputImage.fromFilePath`. Return `Text.Line`s. Close the client when the module is destroyed. Divide places by the size of the upright picture.
- [ ] Rebuild both apps (`npm run ios`, `npm run android`). In each, call `readLines` on the first page of a stored PDF and on a photo taken sideways. Expected: readable lines, `y` growing down the page, and the same order of places on both platforms.
- [ ] Build an Android release (`npm run e2e:build:android`) and repeat one reading: code shrinking must not break ML Kit.
- [ ] `npm run typecheck`, `npm test`, commit "Read the text in a picture".

### Task 2: Days, lengths and amounts

**Files:** Create `src/details/days.ts`, `src/details/find-values.ts`, and tests beside them.

**Produces:**

```ts
// days.ts
type Day = string;                                     // '2026-03-12'
type Length = string;                                  // 'P2Y', 'P18M', 'P90D'
toDay(year: number, month: number, day: number): Day | null;   // null when it does not exist
dayOf(time: number): Day;                              // in the phone's time zone
addLength(day: Day, length: Length): Day;
daysBetween(from: Day, to: Day): number;
formatDay(day: Day): string;                           // '12 Mar 2026'
formatLength(length: Length): string;                  // '2 years', '1 month'
// find-values.ts
type FoundDay = { day: Day; other?: Day };             // `other` when it can be read two ways
findDays(text: string): FoundDay[];
findAmounts(text: string): string[];                   // as printed: '₹54,990'
findLengths(text: string): Length[];
```

- [ ] Test `addLength`:

```ts
test.each([
  ['2026-03-12', 'P2Y', '2028-03-12'],
  ['2026-01-31', 'P1M', '2026-02-28'],
  ['2028-02-29', 'P1Y', '2029-02-28'],
  ['2026-12-15', 'P90D', '2027-03-15'],
])('%s and %s is %s', (day, length, end) => expect(addLength(day, length)).toBe(end));
```

- [ ] Test `findDays`. `25/03/2026`, `2026-03-25`, `25-Mar-26`, `25.03.2026`, `25th March 2026` and `March 25, 2026` are all `[{ day: '2026-03-25' }]`. `03/04/2026` is `[{ day: '2026-04-03', other: '2026-03-04' }]`. `31/02/2026`, `99/99/2026`, `1800 102 4567` and `12:30` are `[]`. Years are 1990 to 2099.
- [ ] Test `findAmounts`: `₹54,990`, `Rs. 1,54,990.00`, `$12.50`, `€ 1.299,00`, `INR 2140` and `46,602.00` are found as printed. `GST 18%`, `12/03/2026` and `9876543210` are not amounts.
- [ ] Test `findLengths`: `2 years`, `1-year`, `one year`, `24 months`, `90 days` give `P2Y`, `P1Y`, `P1Y`, `P24M`, `P90D`.
- [ ] Implement with `Date.UTC` arithmetic only, so daylight saving cannot shift a day. Run `npm run test:unit`, commit "Find dates, amounts and lengths in text".

### Task 3: The rules

**Files:** Create `src/details/types.ts`, `rows.ts`, `labels.ts`, `read-details.ts`, `show.ts`, `test-paper.ts`, and `read-details.test.ts`, `show.test.ts`.

**Consumes:** `TextLine` from Task 1, everything from Task 2.

**Produces:**

```ts
// types.ts
type PaperKind = 'purchase' | 'bill' | 'insurance' | 'service' | 'other';
type LineKey = 'from' | 'number' | 'date' | 'due' | 'start' | 'total' | 'length' | 'end';
/** `value` is a Day for date, due, start and end, a Length for length, and text for the rest.
 *  Empty with `mine` when the user cleared it. */
type Line = { value: string; sure: boolean; mine?: true };
type PaperDetails = { kind: PaperKind; kindMine?: true; lines: Partial<Record<LineKey, Line>> };
const kinds: Record<PaperKind, { title: string; lines: [LineKey, string][] }>;
// read-details.ts
type Reading = { today: Day; monthFirst: boolean; kind?: PaperKind };
readDetails(pages: TextLine[][], reading: Reading): PaperDetails;
// show.ts
endOf(details: PaperDetails): Line | undefined;        // stated, or date plus length
summaryOf(details: PaperDetails, today: Day): string | null;
leftToCheck(details: PaperDetails): number;            // shown lines with a value that is not sure
// test-paper.ts
paper(text: string): TextLine[];   // one row per line; two or more spaces start a new column; '# ' makes it large
```

`kinds`, in this order on the screen:

| Kind | Title | Lines |
|---|---|---|
| purchase | Product purchase | from Shop, date Bought, total Total, length Warranty, end Covered until |
| bill | Bill | from Company, date Bill date, due Due, total Amount |
| insurance | Insurance | from Insurer, number Policy number, start Starts, end Ends |
| service | Service or repair | from Company, date Date, total Total, length Guarantee, end Covered until |
| other | Other paper | date Date, total Total |

**Words** (`labels.ts`, compared in lower case, earlier ones win):

| For | Words |
|---|---|
| kind purchase | tax invoice, warranty, serial no, imei, model no, sold by |
| kind bill | due date, billing period, bill no, meter, units consumed, previous balance |
| kind insurance | policy no, policy number, premium, sum insured, nominee |
| kind service | job card, job sheet, labour, labor, service charge, repair |
| date | invoice date, bill date, purchase date, date of purchase, order date, date of issue, dated, date |
| due | due date, payment due, pay by, due on |
| total | grand total, total amount, amount payable, amount due, net payable, invoice total, total |
| never the total | subtotal, sub total, tax total, total tax, total savings, total items, total qty |
| start | period from, valid from, start date, commencement |
| end | valid until, valid till, valid upto, valid up to, warranty expires, expiry date, end date |
| number | policy number, policy no |
| from | sold by, seller, insurer, issued by |
| length | warranty, guarantee |
| never a length | extended, optional, available, return, exchange, replace within |

**Rules the tests pin:**

- **Kind:** each word counts once. Most matches wins. A tie or none is `other`.
- **Value of a label:** right of it in the same row, else the row directly below that overlaps it sideways.
- **Sure:** a label names it, all matches of the best label agree, the date is not read two ways, and confidence is at least 0.5. A purchase date after `today` is not sure.
- **From and to:** on insurance, a row with two dates and "to" or a dash between them gives start and end.
- **Overlapping words:** the longest label in a place wins, so "Due date" is never "date" and "Subtotal" is never "total".
- **Two-way dates:** the order that other dates on the paper prove. Else `₹`, GST, CGST, VAT, `£` or `€` mean day first, and `$` with "sales tax" means month first. Else `monthFirst`, and then not sure.
- **From:** the labelled name, which is sure. Else the tallest row in the top quarter of page 1 that is no title, date, number or address. Sure only with Ltd, Limited, Pvt, LLP, Inc, LLC or GmbH. Words of 5 or more capitals become "Croma"; "IKEA" stays.
- **Several lengths:** the shortest, not sure.
- **No date label:** a single date on the paper is used, not sure. Several are left empty.

- [ ] Write `test-paper.ts` and the main test:

```ts
const reading = { today: '2026-12-31', monthFirst: false };

test('a purchase', () => {
  const page = paper(`
# CROMA                         Tax Invoice
Invoice Date: 12/03/2026
Samsung Washing Machine         ₹46,602
GST 18%                         ₹8,388
Grand Total                     ₹54,990
Warranty: 2 years from date of purchase`);
  expect(readDetails([page], reading)).toEqual({
    kind: 'purchase',
    lines: {
      from: { value: 'Croma', sure: false },
      date: { value: '2026-03-12', sure: true },
      total: { value: '₹54,990', sure: true },
      length: { value: 'P2Y', sure: true },
    },
  });
});
```

- [ ] Write one like it for a bill (`due` is not taken as `date`), insurance (`Period From 01/04/2026 To 31/03/2027` gives both days, sure), and a service.
- [ ] Write one for each of these:
  - `03/04/2026` with no other hint is not sure, and follows `monthFirst`. With `25/03/2026` also on the paper it is 3 April and sure. With `₹` it is 3 April and sure.
  - "1 year on product, 10 years on motor" after "Warranty" is `P1Y`, not sure.
  - "Extended warranty available for 3 years" and "Return within 30 days" give no length.
  - Two different "Total" values are not sure. "Subtotal" is never used.
  - A value below its label is found. A line with confidence 0.3 is not sure.
  - No lines at all gives `{ kind: 'other', lines: {} }`.
  - With `kind: 'bill'` given, a purchase is read as a bill.
- [ ] Test `endOf`: a stated end wins over a worked-out one. Worked out, it is sure only when both parts are. An `end` that the user cleared gives `undefined`.
- [ ] Test `summaryOf` with `today` `2027-01-01`: every wording in the spec's table, with 31, 30, 1 and 0 days left ("Cover ends in 30 days", "Cover ends tomorrow", "Cover ends today") and one day past ("Cover ended 31 Dec 2026").
- [ ] Implement, run `npm run test:unit`, commit "Work out a paper's details from its text".

### Task 4: Details in the record, saved and synced

**Files:** Modify `src/store/types.ts`, `vault-slice.ts`, `src/sync/versions.ts`, `records.ts`, `merge.ts`, and the tests beside them.

**Produces:** `VaultDocument.details?: PaperDetails` (missing: never read), and actions

```ts
detailsRead({ id, details }: { id: string; details: PaperDetails })
lineEdited({ id, key, value }: { id: string; key: LineKey; value: string })   // sure and mine
lineConfirmed({ id, key }: { id: string; key: LineKey })                      // sure and mine, same value
kindChosen({ id, kind }: { id: string; kind: PaperKind })                     // kindMine; keeps only lines that are mine
```

- [ ] Test the slice:

```ts
test('a reading never replaces what the user entered', () => {
  // date corrected to 2026-03-13 while the paper was being read
  expect(after.lines.date).toEqual({ value: '2026-03-13', sure: true, mine: true });
  expect(after.lines.total).toEqual({ value: '₹54,990', sure: true });
});
```

  Also: a cleared line stays cleared. A reading for another kind than the user chose is dropped. `detailsRead` for a deleted paper changes nothing. Editing a paper that was never read makes `{ kind: 'other', lines }`.
- [ ] Test `changedKeys`: changed details are a change. The same details in a new object are not.
- [ ] Test records: details survive `writeRecord` and `readDocument`. A paper without them is written with `details: null`. Missing or unreadable details are read as `undefined`, and the paper is still accepted. Update the existing "a paper is written with its folder" test for `details: null`.
- [ ] Test merge: a newer record with `details: undefined` (an older Klame) keeps this phone's details and takes the new name. `null` removes them.
- [ ] Test that `loadState` loads a vault saved before there were details.
- [ ] Implement, run `npm test` and `npm run typecheck`, commit "Keep details with the paper, on every phone".

### Task 5: Reading after saving

**Files:** Create `src/details/read-pages.ts`, `src/details/reader.ts`, `src/store/reading-slice.ts`, `reader.test.ts`, `reading-slice.test.ts`. Modify `src/store/root.ts`, `src/store/index.ts`, `src/app/_layout.tsx`.

**Produces:**

```ts
// reading-slice.ts, never saved
type ReadingState = {
  papers: Record<string, 'waiting' | 'reading' | 'failed'>;
  /** What the card is about: the papers of the last adding. Null when there is no card. */
  card: { ids: string[] } | null;
};
actions: readingQueued({ ids, card: boolean }), readingStarted(id), readingEnded({ id, failed }), cardClosed()
// store/index.ts
onPapersAdded(callback: (ids: string[]) => void): () => void;
// read-pages.ts
readPages(document: VaultDocument): Promise<TextLine[][]>;
// reader.ts
makeReader(deps: { pages: typeof readPages; store: typeof store; now(): number; monthFirst: boolean }):
  { add(ids: string[], options?: { card?: boolean; kind?: PaperKind }): Promise<void> };
readPaper(id: string, kind?: PaperKind): void;         // for the sheet; no card
startReading(): () => void;                            // called in RootLayout next to startSync
```

- [ ] `readPages`: an image is read as it is. Each of the first 5 PDF pages is drawn 2600 wide to `pageCache(id)/text-<index>.jpg`, read, and deleted even if reading fails. `pageCount` 0 throws. Do not use a folder that `clearTemporaryCopies` empties: it runs right after files are added.
- [ ] `monthFirst`: whether `Intl.DateTimeFormat().formatToParts` puts the month before the day.
- [ ] Test the reader with a real store and made-up pages:
  - Papers added are read one after the other, and their details are in the store.
  - The second of three fails: it is `failed`, and the other two have details.
  - A paper deleted before its turn is skipped. One deleted while it is read leaves no entry in `papers`.
  - Adding more during a reading extends the card. After everything was read, a new adding starts a new card.
  - When nothing was found in any paper, `card` becomes null.
  - Papers that arrive through `vaultSynced` are not read.
- [ ] Integration: with `renderPage` taking forever, saving a scan still finishes and the paper is in its folder.
- [ ] Implement, run `npm test`, commit "Read papers after they are saved".

### Task 6: The paper's bar and its sheet

**Files:** Create `src/screens/document/details-bar.tsx`, `details-sheet.tsx`, `edit-line.tsx`, `tests/integration/details.test.tsx`. Modify `src/screens/document/index.tsx`, `src/app/(home,recent,search)/document/[id].tsx` (`details` parameter), `src/components/name-field.tsx` (`keyboardType`), `src/components/icon.tsx` (`details`: `list.bullet.rectangle` / `receipt_long`; `forward`: `chevron.right` / `chevron_right`).

**Produces:** `DocumentScreen({ id, showDetails }: { id: string; showDetails?: boolean })`. `/document/<id>?details=1` opens the sheet once the page has landed.

**The bar** is 48 high, between the name and the buttons, in the same glass as the round buttons. Add its height and gap to `below`, so the page makes room for it. Its text:

| State | Text | Tap |
|---|---|---|
| waiting or reading | Reading details… | nothing |
| never read | Read details | reads, stays here |
| failed | Could not read this paper | opens the sheet, to fill in |
| read, no summary | Add details | opens the sheet |
| read | the summary, and "1 to check" when something is | opens the sheet |

**The sheet** has the kind and "Change" on top, then a row for each line of the kind: label left, value right. Empty lines say "Add". Uncertain ones have "Check this" under the value, in `ink` and semibold, not by colour alone. A worked-out end says "From the warranty" below it. It scrolls when text is large.

**Correcting:** text lines use `NameField`. Days use `@expo/ui/community/datetime-picker`. Lengths use a number field and a `SegmentedControl` with Years, Months, Days. Every editor has Save and, when there is a value, Clear. An uncertain line also has "It is right", which confirms it. Changing the kind dispatches `kindChosen`, then `readPaper(id, kind)`.

- [ ] Write integration tests with the purchase from Task 3 as the recognised text:
  - Open the paper: the bar says "Covered until 12 Mar 2028, 1 to check". Tap it: "Bought, 12 Mar 2026", "Warranty, 2 years" and "Shop, Croma, Check this" are there.
  - Correct Bought to 13 Mar 2026: the end becomes 13 Mar 2028.
  - Confirm the shop: "1 to check" is gone.
  - Clear the warranty: "Covered until" says "Add", and the bar says "₹54,990 on 12 Mar 2026".
  - Change the kind to Bill: "Due" appears, and the shop that was confirmed stays as Company.
  - A paper from before: "Read details", then its summary.
  - A paper that cannot be read: "Could not read this paper", and Total can still be filled in.
- [ ] Implement. Every row is one button with a label that says name, value and "Check this" together, for screen readers.
- [ ] Look at it on both platforms: light, dark, the largest text size, and the smallest phone. The page, name, bar and buttons must not overlap.
- [ ] Run `npm test`, commit "Show and correct a paper's details".

### Task 7: The card, the rows and search

**Files:** Create `src/components/reading-card.tsx`. Modify `src/app/_layout.tsx`, `src/components/document-row.tsx` (`RowText`), `src/store/selectors.ts`, `selectors.test.ts`, `tests/integration/details.test.tsx`, `search.test.tsx`.

**The card** lies in `Navigation` after `Tabs`, `space.md` above `useTabBar().top`, in the panel colour. It is hidden when `fullScreen` is, and its 8 seconds only run while it shows.

| State | Title | Below | Tap |
|---|---|---|---|
| reading one | Reading Scan 1 Jan 2027 | | |
| reading more | Reading 2 of 3 papers | | |
| one read | Croma | Covered until 12 Mar 2028, 1 to check | the paper with `?details=1`, in Home's tab |
| more read | 3 papers read | 1 to check | Recent |

Without a known `from` the title is the paper's name. Papers that failed are not counted as read. The card announces its result to screen readers, and fades without moving when motion is reduced.

- [ ] Integration tests: each state above. The card goes after 8 seconds (fake timers), and when the paper is deleted.
- [ ] Test the row: with a summary it has a third line in `meta`. Without one it looks as before. `DocumentRowPreview` shows the same, or the folder would jump when it opens.
- [ ] Test `selectSearch`: "croma" finds a paper named "Scan 24 Dec 2026", a policy number finds its insurance, and "croma invoices" still combines with the folder's name. Change the empty search message to "Search by its name, its folder or its shop."
- [ ] Implement, run `npm test`, commit "Show what was read, and find papers by it".

### Task 8: Reminders

**Files:** Create `src/reminders/plan.ts`, `plan.test.ts`, `src/reminders/index.ts`, `plugins/no-push.js`, `tests/integration/reminders.test.tsx`. Modify `app.json`, `package.json`, `src/app/_layout.tsx`, `details-sheet.tsx`, `tests/support/setup.tsx`.

**Produces:**

```ts
// plan.ts
type Reminder = { id: string; documentId: string; at: number; title: string; body: string };
remindersFor(documents: VaultDocument[], now: number): Reminder[];   // soonest first, 50 at most
// index.ts
startReminders(): () => void;                          // in RootLayout, inside navigation
useRemindersOff(): boolean;                            // the user refused them
```

- [ ] Test `remindersFor`. It picks the first of 30 and 7 days before the end, at 10:00 local time, that is still to come:

```ts
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10).getTime();
// now: 1 Jan 2027, 12:00
// ends 2028-03-12 -> at(2028, 2, 11)
// ends 2027-01-20 -> at(2027, 1, 13)
// ends 2027-01-06 -> none
```

  Titles: "Croma warranty ends 12 Mar 2028", "Warranty ends 12 Mar 2028" without a shop, "guarantee" for a service and "policy" for insurance. The body is the paper's name. Bills have none. Of 60 papers, the 50 soonest.
- [ ] `npx expo install expo-notifications`. In `app.json` add its plugin with `./assets/images/android-monochrome.png` as icon, and `./plugins/no-push`, which deletes `aps-environment` from the iOS entitlements. Run `npx expo config --type introspect`. Expected: no `aps-environment`. If it is still there, move `no-push` before `expo-notifications`, because of the order config plugins run in.
- [ ] `startReminders`: a moment after `vault` changes, and when the app becomes active, cancel everything that is scheduled and schedule `remindersFor` again. Never two runs at once: a change during a run causes one more. Use a `DATE` trigger and an Android channel named "Warranties and policies". No exact-alarm permission.
- [ ] Ask for permission when `remindersFor` is first not empty and the phone has not asked before. If refused, the sheet shows "Reminders are off" with a button to the phone's settings, on papers with an end date.
- [ ] A tap opens `/(home)/document/<id>?details=1`, also when it starts the app. A paper that is gone opens Home.
- [ ] Integration tests against a made-up `expo-notifications` that remembers what is scheduled: correcting the end date leaves only the new reminder. Deleting the paper leaves none. So does "Delete everything". Changing twice in a row ends with the latest.
- [ ] Rebuild both apps. Set an end date 30 days and a few minutes ahead by temporarily changing 10:00, close the app, get the reminder, tap it, see the paper. Undo the change.
- [ ] Run `npm test`, commit "Remind before a warranty or policy ends".

### Task 9: Real papers, end to end, and the README

**Files:** Modify `src/files/open-picker.e2e.ts`, `README.md`. Create `.maestro/flows/details-are-kept.yaml`.

- [ ] Give the sample PDF an invoice date (12 March 2026), a grand total and "Warranty: 2 years". Correct its stream length and the places near its end.
- [ ] Flow: add the paper, wait for "Covered until 12 Mar 2028", restart, and see it again. Run `npm run e2e:build:ios && npm run e2e:test:ios`, then the same for Android. Expected: all flows pass.
- [ ] Ask the user for a few real invoices, and keep them outside the repository. On both platforms read a scan, a photo and a PDF of each. Note what is found, missed and wrong. A wrong value without "Check this" is a bug: add a made-up paper with the same layout to `read-details.test.ts` and fix the rule.
- [ ] On an iPhone and an Android phone, time a 5-page scan, and scroll a folder while it is read. Scrolling must stay smooth.
- [ ] README: a "Details" section with the types and where they show. Under Data and Privacy: papers are read on the phone. On Android, Google's ML Kit does that, and sends Google usage figures (phone model, app version, speed, errors), but never the paper or its text. Add Vision and ML Kit to the tech stack, and `text-reader` to the structure.
- [ ] Run `npm test`, `npm run test:coverage`, `npm run typecheck` and `npx expo-doctor`. Commit "Explain details in the README".
