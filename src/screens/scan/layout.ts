import type { EdgeInsets } from 'react-native-safe-area-context';

import { space } from '@/theme/layout';

type Size = { width: number; height: number };

export const barHeight = 64;
export const shutterSize = 78;
/** The mode switch, the shutter and the room around them. */
const controlsHeight = 48 + space.lg + shutterSize + space.lg * 2;
/** The shape of the camera's photos, so that what is shown is what is taken. */
const PHOTO_RATIO = 3 / 4;

/** The largest upright photo that leaves room for the controls, right below the top bar. */
export function viewfinderFrame(window: Size, insets: Pick<EdgeInsets, 'top' | 'bottom'>) {
  const top = insets.top + barHeight;
  const room = window.height - top - insets.bottom - controlsHeight;
  const height = Math.round(Math.min(window.width / PHOTO_RATIO, Math.max(room, 200)));
  const width = Math.round(height * PHOTO_RATIO);
  return { x: Math.round((window.width - width) / 2), y: top, width, height };
}
