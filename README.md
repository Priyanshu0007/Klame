# Klame

A place on your phone for invoices, insurance papers, receipts and warranties. Folders are your categories. Files are PDFs or photos you add from the system file picker.

- **Home**: your folders, stacked like a filing drawer. Touch and hold one to rename, recolour or delete it.
- **Recent**: what you opened or added last, by day.
- **Search**: finds files by their name or their folder's name.
- **Settings**: space used, light or dark, the default sort, and "Delete everything".

Inside a folder you can sort by date, name or size, and swipe a row to move or delete a file. On a page you can pinch or double tap to zoom, swipe between pages, and pull down to close.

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
- Files are not encrypted by the app and there is no app lock.

## Code

```
modules/pdf-pages/   Native module that draws PDF pages (PDFKit, PdfRenderer)
src/app/             Routes only
src/screens/         One folder per screen, with the parts only it uses
src/components/      Shared parts, including the bottom sheets
src/store/           Redux slices, selectors and saving
src/files/           Importing, sharing and deleting files
src/theme/           Colours, type, spacing and motion
src/utils/           Small helpers
```

Tests sit next to the code they cover. The design and the reasons behind it are in `docs/superpowers/specs`.

`react-native-reanimated` and `react-native-worklets` are pinned to newer releases than Expo suggests, and the shared element transitions were built and tested on those. That is why they are listed under `expo.install.exclude` in `package.json`.
