# Reading view

Approved by the user on 2026-12-24, with "do this with shared element transition and UI should be on point".

**Why:** people could not read an invoice. The page filled 79% of the screen's width, a tap did nothing, and nothing showed that pinch and double tap zoom. Zooming also cut off the start of each line and hid every button.

## What it does

- **Document:** the page is 12 points from the screen's edges, or as large as the height allows. The name and the details take one line each. A round button on the page's corner opens the reading view, and so does tapping the page. A pinch opens it at the size the fingers left.
- **Reading view:** its own screen on the folder's colour. The page is as wide as the screen. A page taller than the room scrolls. A bar at the top has a close button, the name and the page count. An ink pill at the bottom has zoom out, the current zoom and zoom in. Tapping the zoom goes back to full width. Tapping the page hides or shows the bar and the pill.
- **Zoom:** 100% is full width, up to 400%. Double tap goes to 200% and shows the start of the line when the tapped place still fits. Plus from 100% starts at the page's top left. The page stays below the status bar.
- **Leaving:** close, back, the edge swipe on iOS, or pulling the page down. The document shows the page that was being read.

## Shared element

The page is one shared element through list, document and reading view, with the app's `pageTransition`. Only the page being looked at has a tag, so other pages never fly in from the side. Reduced motion fades, as elsewhere.

## Approaches

1. **A reading screen (chosen).** Real shared element transition, and the document screen no longer has two modes.
2. Zoom in place with a larger page. Less code, but hidden modes and small print stay.
3. The system's PDF viewer. Text selection, but it leaves the app's design and differs between iOS and Android.

## Not included

Text selection, search inside a PDF, landscape.
