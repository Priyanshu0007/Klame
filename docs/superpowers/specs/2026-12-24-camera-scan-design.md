# Camera scan

Approved by the user on 2026-12-24, with "use best design skills and follow existing design system", "everything should feel very smooth", "take permission at very correct places" and "follow best practices".

**Why:** papers arrive on paper. Today they can only be added as files that already exist, so filing a bill takes a second app. The user asked for the latest VisionCamera, photos and PDFs, "similar to adobe scan", and edges that can be corrected by hand.

## What it does

- **Start:** the + buttons on Home and in a folder open a sheet with "Scan with camera" and "Choose files".
- **Camera:** full screen, with a Document / Photo switch.
  - **Document:** an outline follows the page live. The picture is taken when the page has been steady, or with the shutter. Auto can be turned off, and the choice is remembered. The camera stays open for more pages.
  - **Photo:** the whole picture is kept as it is. No edges, no flattening.
  - Flash, tap to focus, pinch to zoom, and a stack showing the last page and how many there are.
- **Fix edges:** drag any of the four corners or four sides. A magnifier shows what is under the finger. Corners cannot cross. "Find again" and "Whole picture" are one tap each. When no page was found, it starts from the whole picture.
- **Review:** the pages, flattened. Reorder, rotate, retake, delete, and choose Original, Clean or Black and white.
- **Save:** a name, starting as "Scan 24 Dec 2026", then the existing "Where does this go?" sheet. Pages become one PDF; each photo becomes its own JPEG. From inside a folder it saves there.
- **Leaving** with unsaved pages asks first.

## Permission

- Asked only when the user has tapped "Scan with camera", never at launch.
- The first time, the system's question comes up over the camera screen, which already says what the camera is for.
- After a refusal, the screen explains and offers "Open Settings" and "Choose files instead". Coming back from Settings with access starts the camera without another tap.
- Restricted phones (parental controls, work profiles) get the same screen without a Settings button that could not help.
- No microphone, photo library or location permission is requested.

## Constraints

- Follows the filing drawer design language: ink actions, white paper, no new accent colour. The camera is dark in both modes, because it is a viewfinder.
- The outline, handles and magnifier move on the UI thread. Finding a page never blocks the preview.
- Reduced motion replaces movement with a fade. Every control has a label and is at least 48 points. The edge handles can be moved by assistive technology.
- Everything stays on the phone. Pictures waiting to be saved are removed on save, on discard and at the next launch. They are not kept in the cache, because Android empties it when the phone is full.
- A failed save keeps the pages, so nothing has to be scanned again.

## Approaches

1. **VisionCamera with our own page finder (chosen).** Vision on iOS and OpenCV on Android, behind one local module that also flattens pages and writes the PDF. The app keeps its own design. Costs about 10 MB of download on Android.
2. The system scanners (VisionKit, ML Kit). Little code, but each brings its own screens, and VisionCamera would not be used.
3. An existing add-on. Those found were written for VisionCamera 2 and 3, last updated in 2022 and 2023.

## Left to the builder

How steady counts as steady, the strength of Clean, picture sizes, and the exact layout.

## Not included

Text recognition, ID card, book and whiteboard modes, importing a picture from the library to flatten, adding pages to a document that is already filed.
