# Klame

A place on your phone for invoices, insurance papers, receipts and warranties. Folders are your categories. Files are PDFs or photos that you scan with the camera or add from the system file picker.

- **Home**: your folders, stacked like a filing drawer. Touch and hold one to rename, recolour or delete it.
- **Recent**: what you opened or added last, by day.
- **Search**: finds files by their name or their folder's name.
- **Settings**: space used, sync, light or dark, the default sort, and "Delete everything".

Inside a folder you can sort by date, name or size, and swipe a row to move or delete a file. On a page you can pinch or double tap to zoom, swipe between pages, and pull down to close.

## Scanning

Press + and choose "Scan with camera". The app finds the page, takes its picture once you hold still, and straightens it. All pages become one PDF. The Photo mode keeps a picture as it is, and each photo becomes its own JPEG.

Before saving you can move the corners and sides of a page, reorder, rotate, retake or delete pages, and choose Original, Clean, or Black and white. Pages that are not saved are gone once you leave the camera or close the app, so leaving asks first. The app asks for the camera only when you choose to scan.

Pages are found by Vision on iOS and OpenCV on Android, on the phone itself. On Android, a page with a dark band across its full width can lose that band: move the corners to get it back.

The iOS simulator has no camera. The Android emulator has one: set the back camera to VirtualScene.

## Sync

Settings has a switch that keeps your papers in your own cloud storage too: iCloud on iPhone, Google Drive on Android. It is off until you turn it on. Klame has no server of its own, and the two do not see each other: papers do not follow you from an Android phone to an iPhone.

- It syncs when you open the app or come back to it, and a moment after you change something. It does not run while the app is closed.
- Everything stays on the phone, so the app works without a connection.
- If two phones change the same paper or folder, the change made last wins.
- Turning sync off keeps the papers on the phone and the copy in the cloud.
- "Delete everything" asks whether to delete them only here, or also from the cloud and your other phones.

The copy is in a space that only Klame can open. You will not find it among your files in Drive or in the Files app. **On Android, disconnecting Klame from your Google account deletes that copy.**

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

### Setting up Google Drive

Google only answers apps it knows, so sync on Android does not work until you have done this once, in the [Google Cloud console](https://console.cloud.google.com):

1. Create a project and turn on the **Google Drive API** for it.
2. Under **Google Auth Platform**, fill in the app's name and contact, choose the **External** audience, and add yourself as a test user.
3. Under **Data Access**, add the scope `https://www.googleapis.com/auth/drive.appdata`. It is the only one the app asks for, and Google does not count it as sensitive.
4. Under **Clients**, create one of the type **Android** with the package name from `app.json` and the SHA-1 of the key that signs the app. Nothing has to be copied into the code.

For a development build, this prints the SHA-1 after the first `npm run android`:

```bash
keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android | grep SHA1
```

A release build is signed with another key, and Google Play signs with one of its own. Each needs its own Android client. While the project's status is "Testing", only test users can sign in, and they have to do so again every seven days.

### Setting up iCloud

The simulator needs nothing except being signed in to iCloud. A real iPhone needs the paid Apple Developer Program, because a free account cannot sign an app that uses iCloud. The space is called `iCloud.` followed by the bundle identifier in `app.json`.

Choose the real app identifiers before anyone uses sync. Both clouds tie the papers to them, so papers saved under one identifier cannot be seen under another.

## Where your data lives

- Folder and file records are kept in Redux Toolkit and saved with MMKV.
- The files themselves are copied into the app's own document folder. They are not in MMKV, because MMKV holds everything it stores in memory.
- Nothing is uploaded unless you turn on sync. The phone's own backup (iCloud or Google) may include the app's data.
- With sync on, each paper is a file in your cloud storage, next to a small file with its name and folder. Files there are never changed, only added and removed, so a sync that is cut off does no harm.
- Pictures of pages that are not saved yet wait in the same place. They are removed when you save or leave the camera, or at the next launch.
- Files are not encrypted by the app, on the phone or in the cloud, and there is no app lock.

## Code

```
modules/pdf-pages/     Native module that draws PDF pages (PDFKit, PdfRenderer)
modules/cloud-access/  Native module that asks for access to Drive and looks at iCloud
modules/page-scanner/  Native module that finds and straightens pages (Vision, OpenCV)
src/app/               Routes only
src/screens/           One folder per screen, with the parts only it uses
src/components/        Shared parts, including the bottom sheets
src/store/             Redux slices, selectors and saving
src/files/             Importing, sharing and deleting files
src/sync/              Keeping the phone and the cloud the same
src/scan/              Corners, holding still, writing PDFs and saving a scan
src/theme/             Colours, type, spacing and motion
src/utils/             Small helpers
```

`modules/page-scanner` is a [Nitro](https://nitro.margelo.com) module, because the camera hands its frames to one directly. After changing its `*.nitro.ts` file, run `npm run specs` in that folder and commit what it generates.

Tests sit next to the code they cover. The design and the reasons behind it are in `docs/superpowers/specs`.

`react-native-reanimated` and `react-native-worklets` are pinned to newer releases than Expo suggests, and the shared element transitions were built and tested on those. That is why they are listed under `expo.install.exclude` in `package.json`.
