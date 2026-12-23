import type { HybridObject } from 'react-native-nitro-modules';
import type { CameraOutput } from 'react-native-vision-camera';

export interface PagePoint {
  x: number;
  y: number;
}

export interface PageCorners {
  topLeft: PagePoint;
  topRight: PagePoint;
  bottomRight: PagePoint;
  bottomLeft: PagePoint;
}

export interface PageSize {
  width: number;
  height: number;
}

/** `clean` makes the paper white. `mono` is black ink on white, like a photocopy. */
export type PageLook = 'original' | 'clean' | 'mono';

export interface PageScanner extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /** Off while the camera takes plain photos, so no work is done for them. */
  finding: boolean;

  /**
   * Something for the camera to stream into. Calls `onPage` with the page's corners in camera
   * coordinates, or with nothing when there is no page in sight. The corners are not in order,
   * because the camera does not know which way up the phone is held.
   */
  createFinder(onPage: (corners: PageCorners | undefined) => void): CameraOutput;

  /** The corners of the page in a picture, from 0 to 1 across the upright picture. */
  findPage(path: string): Promise<PageCorners | undefined>;

  /**
   * Writes the page inside `corners` as an upright JPEG, `maxSize` pixels at most on its long side.
   * `turns` are quarter turns clockwise.
   */
  flatten(
    path: string,
    corners: PageCorners,
    turns: number,
    look: PageLook,
    maxSize: number,
    destination: string
  ): Promise<PageSize>;
}
