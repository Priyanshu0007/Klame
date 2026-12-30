import type { PageCorners, PageSize } from 'page-scanner';
import { useImperativeHandle, type Ref } from 'react';
import { View } from 'react-native';
import type { CameraRef } from 'react-native-vision-camera';

import { File } from '@/files/test-file-system';
import { wholePicture } from '@/scan/corners';

type Point = { x: number; y: number };

const usual = {
  allowed: true,
  broken: false,
  /** Whether a page is found in the pictures it takes. */
  findsPage: true,
};

/** What the camera of the phone does in a test. */
export const camera = {
  ...usual,
  taken: 0,
  requestPermission: jest.fn(),
  reset: () => Object.assign(camera, usual, { taken: 0 }),
};

const photoOutput = {
  async capturePhotoToFile() {
    if (camera.broken) throw new Error('The camera is used by another app');
    camera.taken += 1;
    const filePath = `/app/Caches/VisionCamera_${camera.taken}.jpg`;
    new File(filePath).write('picture');
    return { filePath };
  },
};
const device = { hasFlash: true, minZoom: 1, maxZoom: 10 };

function Camera({ ref }: { ref: Ref<Partial<CameraRef>> }) {
  useImperativeHandle(ref, () => ({ convertCameraPointToViewPoint: (point: Point) => point }));
  return <View testID="camera" />;
}

export const visionCamera = {
  Camera,
  useCameraDevice: () => device,
  usePhotoOutput: () => photoOutput,
  useCameraPermission: () => ({
    hasPermission: camera.allowed,
    status: camera.allowed ? 'authorized' : 'not-determined',
    canRequestPermission: !camera.allowed,
    requestPermission: camera.requestPermission,
  }),
};

export const pageScanner = {
  finding: false,
  createFinder: () => ({}),
  findPage: async (): Promise<PageCorners | undefined> => (camera.findsPage ? wholePicture : undefined),
  async flatten(photo: string, ...[, , , , destination]: [PageCorners, number, string, number, string]): Promise<PageSize> {
    await new File(photo).copy(new File(destination));
    return { width: 1200, height: 1600 };
  },
};
