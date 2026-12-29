import { Platform } from 'react-native';
import { Presets, Settings } from 'react-native-pulsar';

const { System } = Presets;
const isAndroid = Platform.OS === 'android';

/**
 * Everything the app says through touch, named after what happened and not after how it feels, so
 * one thing always feels the same. All of them can be called from worklets, on the frame in which
 * something happens.
 *
 * A tap that shows its result at once stays silent, and so does everything that happens by itself,
 * such as sync. On Android only short pulses are used: Pulsar's longer, shaped ones do not count
 * as touch feedback there, and would play for people who turned that off.
 * `docs/superpowers/specs/2026-12-29-haptics-design.md` has the reasons.
 */
export const haptics = {
  /** Another one of several is chosen now, or a line was crossed that decides what letting go does. */
  tick: isAndroid ? System.Android.clockTick : System.selection,
  /** Something is held by the finger now. */
  grab: System.impactLight,
  /** Touching for long enough did something else than a tap. */
  hold: isAndroid ? System.Android.longPress : System.impactMedium,
  /** It does not go any further. */
  limit: System.impactRigid,
  /** The picture is taken, and the phone may move again. */
  shutter: isAndroid ? System.Android.effectDoubleClick : Presets.cameraShutter,
  /** A paper landed in another folder. */
  placed: Presets.plunk,
  /** Something is gone for good. */
  removed: isAndroid ? System.impactHeavy : Presets.thud,
  /** What took a moment has worked. */
  done: System.notificationSuccess,
  /** Something needs an answer that nobody asked for. */
  attention: System.notificationWarning,
  /** It did not work. */
  failed: System.notificationError,
} as const;

/**
 * The ones that iOS plays with an engine of its own, which drops what it is asked for while it is
 * still starting. Pulsar ignores a name it does not know, so the test compares these.
 */
export const enginePresets = ['CameraShutter', 'Plunk', 'Thud'];

/** Gets the first of them ready, so it is neither late nor lost. */
export const prepareHaptics = () => Settings.preloadPresets(enginePresets);
