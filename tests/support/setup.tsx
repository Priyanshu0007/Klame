import '@testing-library/react-native/matchers';

import { AppState, Image } from 'react-native';

require('react-native-gesture-handler/jestSetup');
require('@shopify/flash-list/jestSetup');

// The first test of a file also loads the whole app, which takes long on a computer that is busy or
// has not run the tests before.
jest.setTimeout(60_000);

// Only what is native is replaced. Everything in src is real.

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
// Folders open by an animation the mock never finishes. With reduced motion they open at once.
// The mock file itself is replaced, because expo-router's test helper installs it again.
jest.mock('react-native-reanimated/mock', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => true,
  // It keeps the same one, as the real one does.
  useAnimatedRef: () => require('react').useRef(null),
}));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@swmansion/react-native-bottom-sheet', () => require('./bottom-sheet'));
jest.mock('react-native-keyboard-controller', () => require('react-native-keyboard-controller/jest'));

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
jest.mock('@expo/ui/community/datetime-picker', () => require('./date-picker'));
jest.mock('expo-notifications', () => require('./notifications'));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('pdf-pages', () => ({
  __esModule: true,
  default: { renderPage: jest.fn(async () => ({ width: 1200, height: 1600 })), getPageCount: jest.fn(async () => 1) },
}));
// Finds nothing, unless a test says what the paper says.
jest.mock('text-reader', () => ({ __esModule: true, default: { readLines: jest.fn(async () => []) } }));
jest.mock('cloud-access', () => ({
  __esModule: true,
  default: { getICloudAccount: jest.fn(), isICloudAccount: jest.fn(), getICloudUploads: jest.fn() },
}));
jest.mock('react-native-cloud-storage', () => require('./cloud-storage'));
jest.mock('react-native-vision-camera', () => require('./camera').visionCamera);
jest.mock('page-scanner', () => ({ pageScanner: require('./camera').pageScanner }));

// React Native's own mock leaves out whether the app is open, and the camera waits for that.
AppState.currentState = 'active';
// The mock of jest-expo only answers through a callback, so waiting for it would take forever.
Object.assign(Image, { getSize: async () => ({ width: 1200, height: 1600 }) });
