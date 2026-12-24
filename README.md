# Klame

A place on your phone for invoices, insurance papers, receipts and warranties. Folders are your categories. Files are PDFs or photos that you scan with the camera or add from the system file picker.

- **Home**: your folders, stacked like a filing drawer. Touch and hold one to rename, recolour or delete it.
- **Recent**: what you opened or added last, by day.
- **Search**: finds files by their name or their folder's name.
- **Settings**: space used, light or dark, the default sort, and "Delete everything".

Inside a folder you can sort by date, name or size, and swipe a row to move or delete a file. On a page you can pinch or double tap to zoom, swipe between pages, and pull down to close.

## Scanning

Press + and choose "Scan with camera". The app finds the page, takes its picture once you hold still, and straightens it. All pages become one PDF. The Photo mode keeps a picture as it is, and each photo becomes its own JPEG.

Before saving you can move the corners and sides of a page, reorder, rotate, retake or delete pages, and choose Original, Clean, or Black and white. Pages that are not saved are gone once you leave the camera or close the app, so leaving asks first. The app asks for the camera only when you choose to scan.

Pages are found by Vision on iOS and OpenCV on Android, on the phone itself. On Android, a page with a dark band across its full width can lose that band: move the corners to get it back.

The iOS simulator has no camera. The Android emulator has one: set the back camera to VirtualScene.

## Run it

The app has its own native code, so it needs a development build. Expo Go will not open it.

```bash
npm install
npm run ios      # or: npm run android
```

After the first build, `npm start` is enough unless native packages change.

```bash
npm test
npm run typecheck
npx expo-doctor
```

## Where your data lives

- Folder and file records are kept in Redux Toolkit and saved with MMKV.
- The files themselves are copied into the app's own document folder. They are not in MMKV, because MMKV holds everything it stores in memory.
- Nothing is uploaded. The phone's own backup (iCloud or Google) may include the app's data.
- Pictures of pages that are not saved yet wait in the same place. They are removed when you save or leave the camera, or at the next launch.
- Files are not encrypted by the app and there is no app lock.

## Code

```
modules/pdf-pages/     Native module that draws PDF pages (PDFKit, PdfRenderer)
modules/page-scanner/  Native module that finds and straightens pages (Vision, OpenCV)
src/app/               Routes only
src/screens/           One folder per screen, with the parts only it uses
src/components/        Shared parts, including the bottom sheets
src/store/             Redux slices, selectors and saving
src/files/             Importing, sharing and deleting files
src/scan/              Corners, holding still, writing PDFs and saving a scan
src/theme/             Colours, type, spacing and motion
src/utils/             Small helpers
```

`modules/page-scanner` is a [Nitro](https://nitro.margelo.com) module, because the camera hands its frames to one directly. After changing its `*.nitro.ts` file, run `npm run specs` in that folder and commit what it generates.

Tests sit next to the code they cover. The design and the reasons behind it are in `docs/superpowers/specs`.

`react-native-reanimated` and `react-native-worklets` are pinned to newer releases than Expo suggests, and the shared element transitions were built and tested on those. That is why they are listed under `expo.install.exclude` in `package.json`.
