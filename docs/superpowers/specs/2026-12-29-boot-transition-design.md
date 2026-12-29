# Boot transition: design

## Intent

The app used to cut from the splash screen to Home. Now the folder on the splash screen becomes the first folder on Home, so opening the app looks like the rest of it: one drawer of folders, in one movement.

## Decided by the user

- The boot screen gets a transition that matches the look of the app.

Everything below is our call.

## What happens

1. The splash screen shows the folder with a paper in it, as before. Its image and `app.json` did not change.
2. The paper and the back of the folder go down behind its front, which grows and moves to the first folder's place. On the way it takes that folder's colour.
3. The folder's own tab and pages come up behind it, and then its name.
4. The other folders rise from below the screen, fanned out, and close up in front of it. This is the way they come back when a folder is closed.
5. The title comes in last. The tab bar rises with the folders on Android, and fades in at the start on iOS.

It takes 720 ms and only plays when the app starts, not when it comes back from the background.

## When it does not play

The splash screen fades out in 180 ms instead when:

- there is no folder to become,
- a link opens the app on another screen,
- people asked their phone for less motion.

## How it works

- `src/boot` keeps the splash screen up and holds `progress`, from 0 (the splash screen) to 1 (Home at rest). Nothing else animates; everything that arrives follows it, so nothing can start late or drift.
- `src/screens/home/arrival-geometry.ts` says where things are at each `progress`. At 0 the front lies exactly on the one in the image. Tests hold it to that.
- Home draws the splash folder with the first folder's own card. The splash screen goes away without a fade once that is on the screen, so there is no moment with two folders.
- It starts once a few frames in a row came on time (`src/boot/when-steady.ts`), and after 600 ms at the latest. The first frame after the splash screen can be slow, and the movement would skip its start.
- iOS draws its own tab bar, which cannot be animated before it has been on the screen. A cover in the background colour fades out over it instead, before the first folder gets there.
- Only transforms, opacity, corners and colour change. Nothing is laid out on the way.
- Folders cannot be tapped until they are in place, because an opening folder grows from where its card is.

## Approaches considered

1. **The splash folder becomes the first folder (chosen).** Says what the app is, and uses the movement folders already have.
2. **A fade, or the logo growing until it is gone.** Little code, but any app could have it, and it tells nothing.
3. **An animated splash screen, such as with Lottie.** People would wait for it to end, and it would still have to cut to Home.

## Good to know

- Changing `splash-icon.png` or `imageWidth` also means changing `arrival-geometry.ts` and the drawing in `arriving-folder.tsx`.
- Judge it in a release build. Development builds show their own screen while they load.
