# Klame document vault: design

## Intent

A Google Drive-style app for invoices, insurance papers and related documents. Everything stays on the phone. The point is to find any paper in seconds.

## Decided by the user

- Files come in through Expo's document picker, and since 24 December 2026 through the camera ([design](2026-12-24-camera-scan-design.md)).
- Native tab bar with four tabs, including Home (all folders), Recent and Settings. It floats over the content on both platforms.
- Folders are the user's categories. Files live inside folders. Sort by date.
- Bottom sheets: `@swmansion/react-native-bottom-sheet`.
- Shared element transitions used heavily, on the latest Reanimated.
- State in Redux Toolkit, persisted in MMKV.
- FlashList for every list of files, and as few re-renders as possible.
- Gestures use Gesture Handler with Reanimated: pinch, pan and double tap on a page, swipe on a file row.
- Well-maintained libraries only. The share sheet is `expo-sharing`.
- Expo's recommended folder structure.
- The existing starter app is replaced from scratch.
- No Claude co-author line on commits.

## Our calls

- Fourth tab: **Search**.
- **File bytes live in the app's document directory; MMKV holds the records.** MMKV maps its contents into memory, so storing PDFs there would grow memory use with every file.
- First page of each PDF is rendered to an image at import by a small local Expo module (PDFKit on iOS, PdfRenderer on Android). This gives real thumbnails and one image that can fly from list to full page.
- Accepted types: PDF and images.

## Design language: the filing drawer

| Rule | Meaning |
|---|---|
| Home is a drawer | Full-width folders overlap front to back, with staggered tabs and real pages peeking out |
| Folder colour carries through | Home, folder header and document background share it, so you always know which folder you are in |
| Paper is white | Documents stay white in both modes and are the brightest thing on screen |
| Actions are ink | Primary buttons are near-black, or near-white in dark mode. No accent colour competes with the folders |
| What you tap is what opens | The tapped object becomes the next screen |
| Native where it counts | Tab bar, back gesture, search field, share sheet |

| Token | Light | Dark |
|---|---|---|
| ground | `#F1F3F5` | `#0E1013` |
| panel | `#FFFFFF` | `#181B20` |
| ink | `#161B22` | `#F2F4F6` |
| inkSecondary | `#596270` | `#9BA4B0` |
| line | `#E2E5E9` | `#292E35` |
| action | `#161B22` | `#F2F4F6` |
| onAction | `#FFFFFF` | `#161B22` |
| danger | `#C23A26` | `#FF8A75` |

Folder colours, the same in both modes: gold `#F7BF4D`, fern `#78C998`, tomato `#F58463`, sky `#86B7F8`, lilac `#BDA3F4`, stone `#C9CDD3`. Text on them is always `#161B22`. The back panel and tab are the folder colour at 78% mixed with `#161B22`. In dark mode the document background is the folder colour at 13% mixed with `#101216`.

Type: Archivo. Names and titles use the Expanded width, bold; everything else uses the normal width at 400 and 600. The font files are bundled, because the Google Fonts npm package has no Expanded width. Screen title 36, folder name 25, document title 28, row name 17, body 16, meta 14. Tabular figures for dates and sizes.
Spacing 4, 8, 12, 16, 20, 24, 32. Radius: paper 4 in rows and 7 large, folder 22, panel 30, sheet 44, buttons fully round.

## Screens

- **Home:** the drawer. Each folder's tab shows its file count, and its front shows the name and newest file. Folders overlap with 117 points showing. A round + scans or adds files. Seeded with Invoices (gold), Insurance (fern), Receipts (tomato), Warranties (sky). Long press edits a folder.
- **Folder:** the folder colour fills the header, and files sit on a panel that rises over it. When sorted by date, rows are grouped by month. A pill shows the current order.
- **Document:** the page lies on the folder's colour, nearly as wide as the screen, with the page count above and the name, date, size and folder below. Tapping the page, pinching it or its corner button opens the reading view ([design](2026-12-24-reading-view-design.md)). Share is the main button; Move and More (rename, delete) sit beside it. The tab bar is hidden here.
- **Add files sheet:** first asks whether to scan with the camera or choose files. Then the picked pages fan out at the top, then a list of folders, New folder, and a button naming the destination.
- **Recent:** files by last opened or added, grouped Today, Yesterday, This week, Earlier. Today shows large pages; the rest are rows with a folder-colour marker. Maximum 50.
- **Search:** system search field on iOS. Android's hides behind an icon, so the app draws its own there and copies iOS: tapping Search opens the keyboard, the field rides on top of it (`react-native-keyboard-controller`, Android only), and with the keyboard closed it takes the tab bar's place, between a way back to the last tab and a button that closes the search. Case- and accent-insensitive match on file name and folder name.
- **Settings:** storage used as a bar split by folder colour, theme (system, light, dark), default sort, clear all data.

Sorts: newest first (default), oldest first, name A to Z, largest first. A folder can override the default, and its choice is remembered.

## Transitions

| From | To | Shared |
|---|---|---|
| File row or large page (folder, Recent, Search) | Document | page image |
| Document | Reading view | the page being looked at |

A folder is not a shared element. Those wait until the next screen is there, and the folder has to move as soon as it is tapped. Instead its card grows on Home until it looks exactly like the folder's screen, and that screen then takes its place without an animation. One value from 0 (card) to 1 (whole screen) drives everything that moves: the folder, its name, its list, and the folders in front that it pushes down. It is a spring without a bounce, so Back halfway through turns the folder around. Only transforms and opacity change. The folder's screen is built out of sight during the last few points of the movement, and shown once its list has drawn. On return Home gets the place the list was scrolled to, so the folder closes showing the same files.

Pressing a folder lifts only its back, so it always opens from the same place. The tab bar floats over the content and stays still while folders move. iOS uses its own glass bar. Android's system bar cannot float, so the app draws a floating bar there with the iOS layout (Home, Recent and Settings in a pill, Search in its own circle). The folder name keeps one font size on both ends, because font size does not animate. No transition involves a native header, a tab switch or a sheet. Reduced motion replaces movement with a fade.

On iOS, a swipe from the screen's left edge goes back with the same movement as the Back button. It does not follow the finger: on screens with their own animation, the stack reports a swipe's progress as 0 and then 1, which makes the folder jump. The stack's own swipes are off. Rows and pages leave the edge to this swipe.

## Error handling

- A failed import never leaves a record without a file. Other files in the batch still import, and the user sees which ones failed.
- A locked or damaged PDF still imports, with a plain page tile in place of the thumbnail. Share still works.
- A record whose file is missing shows "This file is no longer on this phone" with a Remove action.
- Deleting asks first. Deleting a non-empty folder offers to move its files or delete them.

## Approaches considered

1. **Redux + MMKV records, files on disk (chosen).** Small, fast start. Needs care to keep records and files in step.
2. **File contents in MMKV as base64.** One store, but about a third larger and held in memory.
3. **SQLite.** Better for thousands of files with text search, but not what was asked for.

## Not in this version

Accounts, cloud sync, text recognition, app lock, web. With no cloud copy, deleting the app deletes the documents.
