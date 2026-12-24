# Camera Scan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add papers with the camera: pages become one PDF with edges that can be corrected by hand, photos stay plain pictures.

**Architecture:** One local Nitro module, `page-scanner`, finds pages (live as a VisionCamera output, and in a still) and flattens them. Everything else is TypeScript: a Redux slice holds the unsaved pages, pure functions do the geometry, steadiness and PDF writing, and three routes in the Home stack show camera, review and edges. Saving goes through the existing `importDocuments`.

**Tech Stack:** Expo SDK 58, React Native 0.88.2, react-native-vision-camera 5.2.5, react-native-nitro-image 0.15.2, react-native-nitro-modules 0.37.2, nitrogen 0.37.2 (dev), Vision and Core Image on iOS, OpenCV 4.14.0 on Android, Reanimated 4.8.1, Gesture Handler 3.3.

**Spec:** `docs/superpowers/specs/2026-12-24-camera-scan-design.md`

## Global Constraints

- Read `https://docs.expo.dev/versions/v58.0.0/` for any Expo API before using it.
- `react-native-reanimated` stays `4.8.1` and `react-native-worklets` stays `0.14.3`.
- No commit carries a Claude co-author line.
- iOS and Android, development build only. `ios/` and `android/` are generated and not committed.
- Colours, type, spacing and motion come only from `src/theme`. No new accent colour.
- Camera permission is requested only after "Scan with camera". No microphone, photo library or location permission.
- Unsaved pictures live in `Paths.document/scan`, not the cache, and are never written to MMKV.
- Everything that follows a finger or a frame runs on the UI thread. No `setState` per frame.
- Every control is at least 48 points and has a label. Reduced motion fades.
- Kebab-case file names. Routes only in `src/app`. Tests sit beside the code they cover.

## Review Focus

- Pressing the shutter twice quickly, or by hand while auto is firing: one picture, not two (Task 5).
- Corners dragged across each other or off the picture: the shape stays convex and inside (Task 2).
- No free space while saving: every page is still there afterwards, and the user is told (Task 4).
- Access refused, then given in Settings: the camera starts without another tap (Task 5).
- Leaving with unsaved pages by the back gesture or button: it asks first (Task 6).

## File Structure

```
modules/page-scanner/              Nitro module: specs, Swift, Kotlin, generated code
src/scan/corners.ts                geometry of the four corners (worklets)
src/scan/steady.ts                 decides when a page has been held still
src/scan/pdf.ts                    writes JPEGs into a PDF
src/scan/scan-files.ts             the scan cache: keep, flatten, clear
src/scan/save-scan.ts              turns unsaved pages into documents
src/store/scan-slice.ts            the unsaved pages
src/components/sheets/choose-folder.tsx   moved out of add-files.tsx, used by both
src/screens/scan/                  camera screen and its parts
src/screens/scan-review/           pages, looks, order, save
src/screens/scan-edges/            corner handles and magnifier
src/app/(home)/scan/               index, review, edges/[id]
```

---

### Task 1: Native module, proven in a build

The riskiest assumption is that VisionCamera 5.2.5 and a local Nitro module build against this Expo version. Prove it before anything depends on it.

**Files:** Create `modules/page-scanner/*`. Modify `package.json`, `app.json`, `tsconfig.json`, `react-native.config.js`.

**Produces** (`import { pageScanner } from 'page-scanner'`):

```ts
type PagePoint = { x: number; y: number };
type PageCorners = { topLeft: PagePoint; topRight: PagePoint; bottomRight: PagePoint; bottomLeft: PagePoint };
type PageLook = 'original' | 'clean' | 'mono';
interface PageScanner {
  /** Off while the camera is taking plain photos. */
  finding: boolean;
  /** Corners in camera coordinates, for `PreviewView.convertCameraPointToViewPoint`. Undefined when no page is in sight. */
  createFinder(onPage: (corners: PageCorners | undefined) => void): CameraOutput;
  /** Corners from 0 to 1 in the upright picture. */
  findPage(path: string): Promise<PageCorners | undefined>;
  /** Writes an upright sRGB JPEG, at most `maxSize` pixels on its long side. `turns` are quarter turns clockwise. */
  flatten(path: string, corners: PageCorners, turns: number, look: PageLook, maxSize: number, destination: string): Promise<{ width: number; height: number }>;
}
```

- [ ] Install the packages. Set `ios.infoPlist.NSCameraUsageDescription` to "Klame uses the camera to scan papers and take photos for your folders." and `android.permissions` to `android.permission.CAMERA`. Block `RECORD_AUDIO`.
- [ ] Write the spec, generate with `nitrogen`, commit the generated code so a build needs no extra step.
- [ ] iOS: `VNDetectDocumentSegmentationRequest`, falling back to `VNDetectRectanglesRequest` where the first is not available. Flatten with `CIPerspectiveCorrection`. Clean divides the page by its own blurred background, then lifts contrast.
- [ ] Android: OpenCV on the brightness plane, at most 480 pixels on the long side. Edges and thresholds, then the largest convex four-sided contour of at least 12% of the frame. Same division for Clean.
- [ ] Build both. Expected: both succeed, and the app opens as before.
- [ ] Call `findPage` and `flatten` on a generated picture of a tilted page on both platforms. Expected: corners within 2% of where they were drawn, the flattened page straight, and Clean with a white background.
- [ ] Commit `Add a module that finds and flattens pages`.

### Task 2: Geometry, steadiness and PDF

**Files:** Create `src/scan/{corners,steady,pdf}.ts` and a test beside each.

**Produces:**
- `wholePicture: PageCorners`; `moveCorner(corners, key, to): PageCorners`; `moveSide(corners, side, by): PageCorners`; `isConvex(corners): boolean`; `largestMove(a, b): number`
- `nextSteady(state: Steady, corners: PageCorners | undefined, now: number, size: number): Steady` with `Steady = { corners; since; armed; progress }`
- `writePdf(images: (() => Promise<Uint8Array>)[], write: (bytes: Uint8Array) => Promise<void>): Promise<void>`

- [ ] Tests for corners: a corner dragged outside stops at 0 or 1; a corner dragged across the opposite side leaves the last convex shape; moving a side keeps the far side still.
- [ ] Tests for steadiness: progress reaches 1 after 900 ms within 2% of movement; movement starts it again; one missing frame does not; after a picture it waits until the page moves more than 12% or leaves for 400 ms.
- [ ] Tests for the PDF: starts with `%PDF-1.4`; every xref offset points at its object; page count matches; a grey JPEG uses `/DeviceGray`; portrait pages are 595 points wide and landscape 842; bytes that are not a JPEG throw.
- [ ] Implement, then open a written file with the system's own PDF reader. Expected: right number of pages, pictures the right way up.
- [ ] Commit `Work out page corners, steadiness and PDF files`.

### Task 3: Unsaved pages

**Files:** Create `src/store/scan-slice.ts`, `src/scan/scan-files.ts`. Modify `src/store/{root,index,persistence,settings-slice}.ts`. Tests: `src/store/scan-slice.test.ts`, `src/store/persistence.test.ts`.

**Produces:**
- `ScanPage = { id; kind: 'page' | 'photo'; photo: string; photoRatio: number; corners: PageCorners; turns: number; look: PageLook; flat: string; ratio: number }`
- actions `scanPageAdded(page)`, `scanPageChanged({ id, ...changes })`, `scanPageRemoved(id)`, `scanPagesOrdered(ids)`, `scanNamed(name)`, `scanCleared()`; settings action `autoCaptureSet(boolean)`
- `keepPhoto(path)`, `makePage(photo, …)`, `remakePage(page, changes)`, `clearScans()`

- [ ] Tests: changes to an id that is gone are ignored; ordering keeps pages it was not told about; `saveState` writes neither the pages nor the name; settings saved before this version load with auto capture on.
- [ ] Clear the scan folder at launch, on discard and after a save, separately from `clearTemporaryCopies`, which also runs after a failed import.
- [ ] Commit `Keep scanned pages until they are saved`.

### Task 4: Saving

**Files:** Create `src/scan/save-scan.ts`, `src/components/sheets/choose-folder.tsx`. Modify `src/components/sheets/add-files.tsx`. Test: `src/scan/save-scan.test.ts`.

**Produces:** `saveScan(pages, name, folderId, existingNames, deps): Promise<{ added: VaultDocument[]; unsaved: string[] }>`; `defaultScanName(pages, now): string`; `<ChooseFolder>`.

- [ ] Tests: three pages and one photo make one PDF of three pages and one JPEG; when the PDF fails, its page ids are in `unsaved` and the photo is still added; the name defaults to "Scan 24 Dec 2026", or "Photo 24 Dec 2026" when there are only photos.
- [ ] Copies, not originals, go to `importDocuments`, so a failure loses nothing.
- [ ] The + buttons open a sheet with "Scan with camera" and "Choose files".
- [ ] Commit `Offer the camera when adding files`.

### Task 5: Camera

**Files:** Create `src/app/(home)/scan/index.tsx`, `src/screens/scan/{index,viewfinder,page-outline,shutter,camera-access,page-stack}.tsx`. Modify `src/app/_layout.tsx`, `src/app/(home,recent,settings,search)/_layout.tsx`, `src/components/icon.tsx`.

- [ ] Access: ask once the screen has appeared; refused shows the reason with "Open Settings" and "Choose files instead"; a phone with no camera says so.
- [ ] Viewfinder at 3:4 on black, so what is shown is what is taken. Tap to focus, pinch to zoom.
- [ ] Outline drawn in the folder's colour, or white, moving on the UI thread between results. The shutter's ring fills while the page is steady.
- [ ] One capture at a time, guarded by a ref. The flattened page lands on the stack. When no page is found, the edges screen opens.
- [ ] The camera runs only while the screen is focused and the app is in front.
- [ ] Commit `Scan pages and take photos with the camera`.

### Task 6: Review

**Files:** Create `src/app/(home)/scan/review.tsx`, `src/screens/scan-review/{index,page-strip,look-sheet,name-sheet}.tsx`.

- [ ] Large pages that swipe, a strip that reorders by touch and hold, and Edges, Rotate, Look, Retake, Delete for the page in view.
- [ ] Save goes to the folder it started from, or opens `<ChooseFolder>`. Success returns to where scanning started.
- [ ] Leaving with unsaved pages asks "Discard 3 pages?" with "Keep scanning" and "Discard".
- [ ] Commit `Review, reorder and save scanned pages`.

### Task 7: Edges

**Files:** Create `src/app/(home)/scan/edges/[id].tsx`, `src/screens/scan-edges/{index,handles,magnifier}.tsx`.

- [ ] Four corners and four sides, each at least 48 points to touch. The magnifier sits away from the finger.
- [ ] "Find again" and "Whole picture" move the corners there rather than jump.
- [ ] Assistive technology can move each corner with increment and decrement actions.
- [ ] Commit `Correct a page's edges by hand`.

### Task 8: Check it on devices

- [ ] Android emulator with a paper in its virtual room: refuse access, allow it, scan two pages, correct an edge, reorder, save, open the PDF.
- [ ] iOS simulator with pictures placed in the app: review, edges, save, light and dark, large text, reduced motion.
- [ ] `npm test`, `npm run typecheck`, `npx expo-doctor`.
- [ ] Update `README.md`, and the Home and Add files lines of the vault design.
- [ ] Commit `Describe scanning in the README`.
