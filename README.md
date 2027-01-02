# ✦ Klame — Document Vault for iPhone and Android

**Keep invoices, insurance papers, receipts and warranties in coloured folders on your phone. Scan them with the camera or add PDFs and photos, find any of them in seconds, and sync through your own iCloud or Google Drive. There is no account to make and no Klame server.**

[![Expo](https://img.shields.io/badge/Expo-SDK_58-black?style=for-the-badge&logo=expo)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React_Native-0.88-blue?style=for-the-badge&logo=react)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Reanimated](https://img.shields.io/badge/Reanimated-4.8-7c3aed?style=for-the-badge)](https://docs.swmansion.com/react-native-reanimated/)
[![Nitro Modules](https://img.shields.io/badge/Native-Nitro_Modules-F7BF4D?style=for-the-badge)](https://nitro.margelo.com)
[![MMKV](https://img.shields.io/badge/Storage-MMKV_v4-78C998?style=for-the-badge)](https://github.com/mrousavy/react-native-mmkv)

---

![Klame's screens standing in a folder](https://cdn.jsdelivr.net/gh/Priyanshu0007/CDN@c72a43fc8a6e91c71a9e327c62b5b11460b30285/klame/klame-cover.png)

*Every paper in its folder. The papers in these screenshots are made up.*

---

## 📋 Table of Contents

- [Screenshots](#-screenshots)
- [Key Features](#-key-features)
- [Scanning](#-scanning)
- [Details](#-details)
- [Sync](#-sync)
- [Tech Stack](#️-tech-stack)
- [Architecture Overview](#️-architecture-overview)
- [Project Structure](#-project-structure)
- [Screens](#-screens)
- [Getting Started](#-getting-started)
- [Tests](#-tests)
- [Set Up Sync](#-set-up-sync)
- [Design System](#-design-system)
- [Data and Privacy](#-data-and-privacy)

---

## 📸 Screenshots

### 🗂️ Folders and papers

| Home | A folder | A paper |
| :---: | :---: | :---: |
| <img src="https://cdn.jsdelivr.net/gh/Priyanshu0007/CDN@c72a43fc8a6e91c71a9e327c62b5b11460b30285/klame/klame-home.png" alt="Folders stacked like a filing drawer" width="260"> | <img src="https://cdn.jsdelivr.net/gh/Priyanshu0007/CDN@c72a43fc8a6e91c71a9e327c62b5b11460b30285/klame/klame-folder.png" alt="Invoices grouped by month" width="260"> | <img src="https://cdn.jsdelivr.net/gh/Priyanshu0007/CDN@c72a43fc8a6e91c71a9e327c62b5b11460b30285/klame/klame-document.png" alt="A three-page policy on its folder's colour" width="260"> |
| *Folders stack like a filing drawer, with the newest papers peeking out.* | *Papers by month. Swipe a row to move or delete it.* | *A paper lies on its folder's colour, with its other pages behind it.* |

### 📄 Scanning a paper

| Fix the edges | Review before saving |
| :---: | :---: |
| <img src="https://cdn.jsdelivr.net/gh/Priyanshu0007/CDN@c72a43fc8a6e91c71a9e327c62b5b11460b30285/klame/klame-scan-edges.png" alt="The found page outlined on the photo" width="260"> | <img src="https://cdn.jsdelivr.net/gh/Priyanshu0007/CDN@c72a43fc8a6e91c71a9e327c62b5b11460b30285/klame/klame-scan-review.png" alt="The straightened page with its tools" width="260"> |
| *The page is found on the phone. Drag a corner or a side to correct it.* | *The same photo, straightened and cleaned. Reorder, rotate or retake pages, then save them as one PDF.* |

### 🔎 Finding things again

| Recent | Search | Settings |
| :---: | :---: | :---: |
| <img src="https://cdn.jsdelivr.net/gh/Priyanshu0007/CDN@c72a43fc8a6e91c71a9e327c62b5b11460b30285/klame/klame-recent.png" alt="Recently opened papers by day" width="260"> | <img src="https://cdn.jsdelivr.net/gh/Priyanshu0007/CDN@c72a43fc8a6e91c71a9e327c62b5b11460b30285/klame/klame-search.png" alt="Search results for warranties" width="260"> | <img src="https://cdn.jsdelivr.net/gh/Priyanshu0007/CDN@c72a43fc8a6e91c71a9e327c62b5b11460b30285/klame/klame-settings.png" alt="Space used by each folder, sync and appearance" width="260"> |
| *What you opened or added last, by day.* | *By a paper's name or its folder's.* | *Space used by folder, sync, and light or dark.* |

### 🌙 Dark mode

<img src="https://cdn.jsdelivr.net/gh/Priyanshu0007/CDN@c72a43fc8a6e91c71a9e327c62b5b11460b30285/klame/klame-dark.png" alt="The home screen in dark mode" width="260">

*The folders keep their colours at night.*

---

## 🚀 Key Features

- **A drawer, not a file list**: folders are your categories. Touch and hold one to rename, recolour or delete it. A deleted folder can be brought back, papers and all, for a few seconds.
- **Scan or add**: use the camera, or pick PDFs and photos from the system file picker.
- **One movement**: a folder opens into its list, and a paper opens out of its row, without a cut between screens.
- **A real reader**: pinch or double tap to zoom, swipe between pages, pull down to close.
- **Reads your papers**: finds the shop, the date, the total and the end of a warranty, on the phone itself, and reminds you before a warranty or policy ends. It knows government documents, assignments, books and newspapers too.
- **Search**: finds papers by their name, their folder's name, the shop, a title, an author or a policy number, and ignores accents.
- **Your own cloud**: optional sync through iCloud on iPhone and Google Drive on Android.
- **Works offline**: every paper stays on the phone, with or without sync.
- **Light and dark**: follows the phone, or your choice in Settings.

---

## 📷 Scanning

Press **+** and choose "Scan with camera". The app finds the page, takes its picture once you hold still, and straightens it. All pages become one PDF. The Photo mode keeps a picture as it is, and each photo becomes its own JPEG.

Before saving you can move the corners and sides of a page, reorder, rotate, retake or delete pages, and choose Original, Clean, or Black and white. Pages that are not saved are gone once you leave the camera or close the app, so leaving asks first. The app asks for the camera only when you choose to scan.

Pages are found by Vision on iOS and OpenCV on Android, on the phone itself. On Android, a page with a dark band across its full width can lose that band: move the corners to get it back.

---

## 🧾 Details

After a paper is saved, the app reads it and works out what kind it is and what matters about it. This happens on the phone, also without a connection.

| Type | What it looks for |
|------|-------------------|
| Product purchase | Shop, date, total, warranty, covered until |
| Bill | Company, date, due date, amount |
| Insurance | Insurer, policy number, start, end |
| Service or repair | Company, date, total, guarantee, covered until |
| Government document | Name, office that issued it, number, date, how long it is valid, valid until |
| Assignment | Title, school, course code, due date |
| Book | Title, author, publisher |
| Newspaper | Name, date |
| Other paper | Title, date, total |

- A card says what was read, such as "Croma, Covered until 12 Mar 2028" or "Gitanjali, by Rabindranath Tagore". The same line stands below the paper in lists, and on the paper itself.
- Tap it there to see every line, correct it or change the type. What you enter is never replaced.
- Nothing is guessed: what is not found stays empty, and what is uncertain says "Check this", in lists and reminders too.
- A warranty is filled in only when the paper states how long it lasts or when it ends.
- A reminder comes 30 days before a warranty, guarantee or policy ends or a government document expires, or a week before if less time is left. The app asks to send notifications only once there is something to remind you of.
- Papers that were added before, or by an older version, have a "Read details" button.

Text is found by Vision on iOS and ML Kit on Android. The rules that make sense of it are in `src/details`, and look for English words in Latin script. They read the first five pages.

---

## 🔄 Sync

Settings has a switch that keeps your papers in your own cloud storage too: iCloud on iPhone, Google Drive on Android. It is off until you turn it on. The two do not see each other, so papers do not follow you from an Android phone to an iPhone.

- It syncs when you open the app or come back to it, and a moment after you change something. It does not run while the app is closed.
- Choose Manual in Settings to sync only when you press “Sync now”.
- If two phones change the same paper or folder, the change made last wins.
- Turning sync off keeps the papers on the phone and the copy in the cloud.
- "Delete everything" asks whether to delete them only here, or also from the cloud and your other phones.

The copy is in a space that only Klame can open. You will not find it among your files in Drive or in the Files app. **On Android, disconnecting Klame from your Google account deletes that copy.**

---

## 🛠️ Tech Stack

### Core Framework

| Technology | Version | Role |
|------------|---------|------|
| [Expo](https://expo.dev) | `SDK 58` | Development builds, native modules, config plugins |
| [React Native](https://reactnative.dev) | `0.88` | Mobile UI library |
| [React](https://react.dev) | `19.3` | UI library, with the React Compiler on |
| TypeScript | `6.x` | Strict typing |
| [Expo Router](https://docs.expo.dev/router/introduction/) | `58` | File-based routes, native tabs |

### Interface & Motion

| Technology | Version | Role |
|------------|---------|------|
| [Reanimated](https://docs.swmansion.com/react-native-reanimated/) | `4.8` | Shared element transitions, springs and CSS transitions |
| [Gesture Handler](https://docs.swmansion.com/react-native-gesture-handler/) | `3.3` | Zooming, paging and pulling pages |
| [React Native Bottom Sheet](https://github.com/software-mansion/react-native-bottom-sheet) | `1.1` | Sheets |
| [FlashList](https://shopify.github.io/flash-list/) | `2.3` | Long lists |
| [Sortables](https://github.com/MatiPl01/react-native-sortables) | `1.11` | Dragging scanned pages into order |
| [Pulsar](https://docs.swmansion.com/pulsar/) | `1.7` | Haptics |

### Camera, Files & State

| Technology | Version | Role |
|------------|---------|------|
| [VisionCamera](https://visioncamera.margelo.com) | `5.2` | Camera preview and frames |
| [Nitro Modules](https://nitro.margelo.com) | `0.37` | The page scanner's link between Swift, Kotlin and TypeScript |
| Vision · [OpenCV](https://opencv.org) | iOS · `4.14` | Finding pages, on iOS and Android |
| PDFKit · PdfRenderer | — | Drawing PDF pages, on iOS and Android |
| Vision · [ML Kit](https://developers.google.com/ml-kit/vision/text-recognition/v2) | iOS · `16.0` | Reading the text on a page, on iOS and Android |
| [Expo Notifications](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) | `58.1` | Reminders, set on the phone without a server |
| [Redux Toolkit](https://redux-toolkit.js.org) | `2.16` | Folders, papers, settings and sync state |
| [MMKV](https://github.com/mrousavy/react-native-mmkv) | `4.3` | Saving that state |
| [Cloud Storage](https://github.com/kuatsu/react-native-cloud-storage) | `3.3` | iCloud and Google Drive |

---

## 🏗️ Architecture Overview

```
     ┌───────────────────┐        ┌───────────────────┐
     │      Camera       │        │    File picker    │
     │  (VisionCamera)   │        │   PDFs · photos   │
     └─────────┬─────────┘        └─────────┬─────────┘
               ▼                            │
     ┌───────────────────┐                  │
     │   page-scanner    │                  │
     │  Vision · OpenCV  │                  │
     └─────────┬─────────┘                  │
               │ one PDF                    │
               ▼                            ▼
     ┌────────────────────────────────────────────────┐
     │                    The phone                   │
     │                                                │
     │   Redux Toolkit ──► MMKV      Document folder  │
     │   names, folders, dates       the files        │
     └───────────────────────┬────────────────────────┘
                             │ only when sync is on
                             ▼
     ┌────────────────────────────────────────────────┐
     │              Your own cloud storage            │
     │      iCloud (iPhone) · Google Drive (Android)  │
     └────────────────────────────────────────────────┘
```

### Key Architectural Decisions

- **Files stay out of MMKV**: it holds everything it stores in memory, so papers are copied into the app's document folder and only their records are saved there.
- **A record needs its file**: a paper is listed only once its file is stored, and files are deleted only after their records.
- **Nothing is overwritten when data is unreadable**: records that cannot be read are set aside, and files without a record are kept until you delete everything.
- **The cloud copy is only added to and removed from**: files there are never changed, so a sync that is cut off does no harm.
- **Every change has a version**: a small Redux middleware stamps each folder and paper that changes, whichever action changed it, and merging compares the stamps.
- **The scanner is a Nitro module**: the camera hands its frames to one directly.

---

## 📁 Project Structure

```
Klame/
├── modules/
│   ├── page-scanner/     # Finds and straightens pages (Vision, OpenCV), with Nitro
│   ├── pdf-pages/        # Draws PDF pages (PDFKit, PdfRenderer)
│   ├── text-reader/      # Finds the text in a picture (Vision, ML Kit)
│   └── cloud-access/     # Asks for access to Drive and looks at iCloud
├── plugins/              # Changes to the native projects
├── src/
│   ├── app/              # Routes only
│   ├── screens/          # One folder per screen, with the parts only it uses
│   ├── components/       # Shared parts, including the bottom sheets
│   ├── store/            # Redux slices, selectors and saving
│   ├── files/            # Importing, sharing and deleting files
│   ├── scan/             # Corners, holding still, writing PDFs and saving a scan
│   ├── details/          # What a paper says: reading it, and the rules for that
│   ├── reminders/        # Before a warranty or policy ends
│   ├── sync/             # Keeping the phone and the cloud the same
│   ├── theme/            # Colours, type, spacing and motion
│   ├── haptics/          # What the app says through touch
│   ├── hooks/
│   └── utils/
├── tests/                # Integration tests, and what they share
├── .maestro/             # End-to-end tests
├── scripts/              # Building and running the end-to-end tests
├── assets/               # Icons and the Archivo typeface
└── docs/superpowers/     # The design of each part, and the reasons behind it
```

Unit tests sit next to the code they cover.

---

## 📱 Screens

| Screen | What it does |
|--------|--------------|
| Home | Your folders, stacked like a filing drawer |
| Folder | Its papers by date, name or size |
| Document | One paper on its folder's colour: what it says, share, move, rename or delete |
| Reader | The page on the whole screen, with zoom |
| Scan | The camera, with automatic capture |
| Edges · Review | Correct, order and name pages before saving |
| Recent | What you opened or added last, by day |
| Search | Papers by their name, their folder's, the shop, a title, an author or a policy number |
| Settings | Space used, sync, appearance, default sort, "Delete everything" |

---

## 💻 Getting Started

### Prerequisites

- Node.js `22.13+` or `24.3+`
- Xcode for iOS, or Android Studio for Android

The app has its own native code, so it needs a development build. Expo Go will not open it.

### Installation

```bash
# Clone the repository
git clone https://github.com/Priyanshu0007/Klame.git
cd Klame

# Install dependencies
npm install

# Build and open the app
npm run ios      # or: npm run android
```

After the first build, `npm start` is enough unless native packages change.

The iOS simulator has no camera. The Android emulator has one: set the back camera to VirtualScene.

### Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start the development server |
| `npm run ios` | Build and run on iOS |
| `npm run android` | Build and run on Android |
| `npm test` | Run the unit and integration tests |
| `npm run typecheck` | Run the TypeScript compiler |
| `npx expo-doctor` | Check the project's packages and config |

After changing the `*.nitro.ts` file in `modules/page-scanner`, run `npm run specs` in that folder and commit what it generates.

### Release Size

- **OpenCV is our own small build**: only the three modules the scanner uses, which saves about 16 MB. To change its version or modules, edit and run `modules/page-scanner/opencv/build.sh`, then commit what it makes. There is no 32-bit x86 version, so scanning does not work on such an emulator.
- **Android release builds are shrunk**: R8 removes unused code and resources, and only the two kinds of processor that phones have are included. This is set in `app.json`.
- **iOS archives lose the symbols of finished frameworks**: `plugins/strip-frameworks.js` does this and keeps a copy with the archive's dSYMs for crash reports.

After changing a plugin or its settings in `app.json`, run `npx expo prebuild` to make the native folders again.

`react-native-reanimated` and `react-native-worklets` are pinned to newer releases than Expo suggests, because the shared element transitions were built and tested on those. That is why they are listed under `expo.install.exclude` in `package.json`.

---

## 🧪 Tests

| Kind | Where | What it is for |
|------|-------|----------------|
| Unit (Jest) | Next to the code | The rules: saving, sorting, merging, writing PDFs, reading details, sync |
| Integration (Jest, React Native Testing Library) | `tests/integration` | The whole app in memory, used by its labels. Only native packages are replaced |
| End to end (Maestro) | `.maestro` | A release build on a real simulator or emulator: restarts, stored files, quick taps |

```bash
npm test                    # unit and integration
npm run test:unit           # only the unit tests
npm run test:integration    # only the integration tests, for both platforms
npm run test:watch          # again after each change
npm run test:coverage       # fails when too little is covered
```

### End to end

These run on your computer only. Install Maestro, which needs Java 17 or newer, and make a simulator for it:

```bash
curl -fsSL "https://get.maestro.mobile.dev" | MAESTRO_VERSION=2.14.0 bash
xcrun simctl create "Klame e2e" "iPhone 17"
```

For Android, make an emulator with the name `Klame_test` in Android Studio's Device Manager. The test builds are for ARM only, so they need a Mac with Apple silicon.

**Each test deletes Klame's data on that simulator or emulator.** Do not keep papers there.

```bash
npm run e2e:build:ios       # or e2e:build:android, again after each change to the app
npm run e2e:test:ios        # or e2e:test:android
scripts/e2e-test.sh ios .maestro/flows/paper-is-kept.yaml    # only one
```

The builds go to `build/e2e`, the results and screenshots to `build/e2e/results`. In these builds the file picker is replaced by one that always gives the same sample paper (`src/files/open-picker.e2e.ts`). Normal builds do not contain it. The camera and real cloud storage are not covered.

---

## 🔑 Set Up Sync

Choose the real app identifiers before anyone uses sync. Both clouds tie the papers to them, so papers saved under one identifier cannot be seen under another.

### Google Drive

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

### iCloud

The simulator needs nothing except being signed in to iCloud. A real iPhone needs the paid Apple Developer Program, because a free account cannot sign an app that uses iCloud. The space is called `iCloud.` followed by the bundle identifier in `app.json`.

---

## 🎨 Design System

- **Six folder colours**: gold, fern, tomato, sky, lilac and stone. They look the same in light and dark mode, and a new folder takes the first one that is free.
- **Quiet everywhere else**: a cool grey ground, white panels and dark ink, so the folders are the only strong colour on screen.
- **Papers stay white**: a document looks like paper in both modes.
- **Type**: Archivo Expanded Bold for titles and folder names, Archivo for the rest.
- **Motion**: screens, folders and pages move together on one curve, and the controls appear once they have landed. Reduced motion is respected.
- **Touch**: the phone answers when something is chosen, held, moved, deleted, saved or goes wrong. Plain taps stay silent.

---

## 🔒 Data and Privacy

- Folder and paper records are kept in Redux Toolkit and saved with MMKV. The files are in the app's own document folder.
- Nothing is uploaded unless you turn on sync. The phone's own backup (iCloud or Google) may include the app's data.
- Papers are read on the phone. Neither a paper nor its text is sent anywhere for that.
- On Android, Google's ML Kit finds the text. It [sends Google usage figures](https://developers.google.com/ml-kit/android-data-disclosure), such as the phone's model, the app's version, an identifier of the installation, speed and errors, and offers no way to turn that off. It never sends the picture or the text. iOS has nothing like it.
- Reminders are set on the phone, without a server. They show the shop and the paper's name, also on the lock screen if your phone shows notifications there.
- With sync on, each paper is a file in your cloud storage, next to a small file with its name, folder and details.
- Pictures of pages that are not saved yet are removed when you save or leave the camera, or at the next launch.
- Files are not encrypted by the app, on the phone or in the cloud, and there is no app lock.

---

**Built with ♥ by [Priyanshu Gupta](https://priyanshu0007.vercel.app)**

[![GitHub](https://img.shields.io/badge/GitHub-Priyanshu0007-181717?style=flat-square&logo=github)](https://github.com/Priyanshu0007)
[![Portfolio](https://img.shields.io/badge/Portfolio-Live-22c55e?style=flat-square&logo=vercel)](https://priyanshu0007.vercel.app)
