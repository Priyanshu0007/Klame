const mockPlay = jest.fn();
const mockPreload = jest.fn();

jest.mock('react-native/Libraries/TurboModule/TurboModuleRegistry', () => {
  const actual = jest.requireActual('react-native/Libraries/TurboModule/TurboModuleRegistry');
  const pulsar = { Pulsar_play: mockPlay, Pulsar_preloadPresets: mockPreload };
  return {
    ...actual,
    getEnforcing: (name: string) => (name === 'RNPulsar' ? pulsar : actual.getEnforcing(name)),
  };
});

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));

type Haptics = typeof import('./index');

/** What is chosen for a platform is decided once, when the module loads. */
function loadOn(os: 'ios' | 'android') {
  let loaded: Haptics | undefined;
  jest.isolateModules(() => {
    require('react-native').Platform.OS = os;
    loaded = require('./index');
  });
  return loaded!;
}

const played = ({ haptics }: Haptics) =>
  Object.values(haptics).map((play) => {
    mockPlay.mockClear();
    play();
    expect(mockPlay).toHaveBeenCalledTimes(1);
    return mockPlay.mock.calls[0][0] as string;
  });

test.each(['ios', 'android'] as const)('on %s, no two meanings feel the same', (os) => {
  const names = played(loadOn(os));
  expect(new Set(names).size).toBe(names.length);
});

test('on Android, nothing plays for people who turned touch feedback off', () => {
  // Plunk is a single pulse. Pulsar's other presets have to be tried with the setting off first.
  const known = (name: string) => name.startsWith('System') || name === 'Plunk';
  expect(played(loadOn('android')).filter((name) => !known(name))).toEqual([]);
});

test('everything that needs the engine on iOS is made ready before it is needed', () => {
  const ios = loadOn('ios');
  ios.prepareHaptics();
  const needEngine = played(ios).filter((name) => !name.startsWith('System'));
  expect(mockPreload.mock.calls[0][0].toSorted()).toEqual(needEngine.toSorted());
});
