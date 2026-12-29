# Haptics: design

## Intent

The phone should answer the finger where that tells people something, and stay still everywhere else. A haptic that plays for everything soon means nothing.

## Decided by the user

- [Pulsar](https://docs.swmansion.com/pulsar/) plays the haptics, behind a wrapper of our own.
- Which haptic goes where is to be chosen with great care.

Everything below is our call.

## The wrapper

`src/haptics` is the only place that knows Pulsar. Screens ask for what happened (`haptics.placed()`), not for how it feels, so one thing feels the same everywhere, and a feeling is changed in one line. All of them are worklets and can play on the frame in which a gesture does something. `expo-haptics` is gone.

| Name | Means | iOS | Android |
|---|---|---|---|
| `tick` | Another one of several is chosen, or a line was crossed that decides what letting go does | selection | clock tick |
| `grab` | Something is held by the finger | light impact | light impact |
| `hold` | Touching for long did something else than a tap | medium impact | long press |
| `limit` | It does not go any further | rigid impact | rigid impact |
| `shutter` | The picture is taken, and the phone may move again | Camera Shutter | double click |
| `placed` | A paper landed in another folder | Plunk | Plunk |
| `removed` | Something is gone for good | Thud | heavy impact |
| `done` | What took a moment has worked | success | success |
| `attention` | Something needs an answer that nobody asked for | warning | warning |
| `failed` | It did not work | error | error |

## Where they play

| Place | Haptic |
|---|---|
| Tab bar on Android: dragging the pill onto another tab | `tick` |
| Segmented controls, sort order, folder in a list, folder colour, page look, flash, Auto | `tick`, only when the choice changes |
| Sync switch | `tick` on Android. iOS plays its own |
| Long press on a folder or a large page | `hold` |
| Pulling a page down to close it | `tick` when letting go would close it, and again when it no longer would |
| Pinching a page | `limit` at the largest size, once per pinch |
| Camera: picture taken, by hand or by itself | `shutter` |
| Camera: no page in the picture, or "Find again" finds none | `attention` |
| Camera: leaving with unsaved pages | `attention` with the question, `removed` on Discard |
| Edges of a page | `grab` on touch, `limit` once per drag when the page would fold |
| Pages of a scan, dragged into order | Sortables plays its own, through Pulsar |
| Scan saved, files added | `done` |
| Paper moved | `placed`, only when the folder is another one |
| Paper, page, folder or everything deleted | `removed`, after the question is answered |
| Saving, sharing, importing or changing a page fails | `failed`, together with the message |

## What stays silent

- **Taps that show their result at once:** buttons, tabs, opening a folder or paper, going back, turning pages, opening a sheet.
- **Choosing what is chosen already.** Nothing changed.
- **What happens by itself,** such as sync. The phone may be in a pocket.
- **The camera finding a page.** It finds and loses pages many times a second, and a phone that should be held still must not shake.

## Rules

- **One event, one haptic.** Two in a row are felt as one blur.
- **The shutter plays after the exposure.** Before it, the phone would shake while small print is photographed. This replaces the impact that used to play when the button was pressed.
- **Limits speak once per gesture.** A finger resting on a limit would otherwise buzz.
- **Android's touch feedback setting is respected.** Android does not count Pulsar's longer, shaped presets (Camera Shutter, Thud) as touch feedback, and plays them for people who turned that off. So Android gets short pulses for those two. A test keeps it that way.
- **iOS gets three presets ready at launch.** Its engine drops what it is asked for while it is still starting.

## Approaches considered

1. **A wrapper with names for what happened (chosen).** One list to read and tune.
2. **Pulsar called from the screens.** Less code, but the same event soon feels different in two places.
3. **Haptics inside the button component.** Reaches everything at once, and makes everything buzz.
4. **Continuous haptics that follow a finger, with Pulsar's composers.** Fits zooming and dragging in theory, but reading should be quiet, and these also ignore Android's setting.

## Good to know

- Pulsar has native code, so the app has to be built again after installing it.
- Simulators do not vibrate. In debug builds Pulsar plays a sound there in place of each haptic.
- How strong something feels depends on the phone. Judge that on real ones, most of all `removed` and `placed` on Android.
