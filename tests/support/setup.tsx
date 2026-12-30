import '@testing-library/react-native/matchers';

import type { ReactNode } from 'react';

require('react-native-gesture-handler/jestSetup');
require('@shopify/flash-list/jestSetup');

// Only what is native is replaced. Everything in src is real.

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
// Folders open by an animation the mock never finishes. With reduced motion they open at once.
// The mock file itself is replaced, because expo-router's test helper installs it again.
jest.mock('react-native-reanimated/mock', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => true,
}));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@swmansion/react-native-bottom-sheet', () => {
  const { View } = require('react-native');
  return {
    BottomSheetProvider: ({ children }: { children: ReactNode }) => children,
    ModalBottomSheet: ({ index, children }: { index: number; children: ReactNode }) =>
      index ? <View>{children}</View> : null,
  };
});

jest.mock('react-native-mmkv', () => {
  const saved = new Map<string, string>();
  return {
    createMMKV: () => ({
      getString: (key: string) => saved.get(key),
      set: (key: string, value: string) => void saved.set(key, value),
      clearAll: () => saved.clear(),
    }),
  };
});
jest.mock('react-native-pulsar', () => {
  // Any preset, such as Presets.System.impactLight.
  const preset: () => void = new Proxy(() => {}, { get: () => preset });
  return { Presets: preset, Settings: { preloadPresets: () => {} } };
});

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(),
  setOptions: jest.fn(),
  hide: jest.fn(),
}));
jest.mock('expo-file-system', () => require('@/files/test-file-system'));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('pdf-pages', () => ({
  __esModule: true,
  default: { renderPage: jest.fn(async () => ({ width: 1200, height: 1600 })), getPageCount: jest.fn(async () => 1) },
}));
jest.mock('cloud-access', () => ({
  __esModule: true,
  default: { getICloudAccount: jest.fn(), isICloudAccount: jest.fn(), getICloudUploads: jest.fn() },
}));
jest.mock('react-native-cloud-storage', () => require('./cloud-storage'));

jest.mock('@/screens/scan', () => ({ ScanScreen: () => null }));
jest.mock('@/screens/scan-review', () => ({ ScanReview: () => null }));
jest.mock('@/screens/scan-edges', () => ({ ScanEdges: () => null }));
