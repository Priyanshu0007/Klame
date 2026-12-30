import CloudAccess from 'cloud-access';
import { CloudStorage } from 'react-native-cloud-storage';

import { connect, forgetToken } from './cloud';

jest.mock('cloud-access', () => ({
  __esModule: true,
  default: { getDriveToken: jest.fn(), forgetDriveToken: jest.fn() },
}));
jest.mock('@/files/vault-files', () => ({}));
jest.mock('expo-file-system', () => ({}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

jest.mock('react-native-cloud-storage', () => ({
  CloudStorage: jest.fn(),
  CloudStorageError: class extends Error {
    constructor(message: string, code: string) {
      super(message);
      Object.assign(this, { code });
    }
  },
  CloudStorageErrorCode: { NETWORK_ERROR: 'ERR_NETWORK_ERROR' },
  CloudStorageProvider: {},
  CloudStorageScope: {},
}));

/** What the library calls before every request to Drive. */
const driveToken = (
  jest.mocked(CloudStorage).mock.calls[0][1] as unknown as { accessToken: () => Promise<string | null> }
).accessToken;
const getToken = jest.mocked(CloudAccess.getDriveToken);

beforeEach(async () => {
  jest.useFakeTimers();
  await forgetToken();
  jest.clearAllMocks();
  connect('me@example.com');
  getToken.mockResolvedValueOnce('first').mockResolvedValueOnce('second');
});

test('one token does for many requests, but not for good', async () => {
  expect(await driveToken()).toBe('first');
  jest.advanceTimersByTime(59_000);
  expect(await driveToken()).toBe('first');
  jest.advanceTimersByTime(1_000);
  expect(await driveToken()).toBe('second');
});

test('another account gets a token of its own', async () => {
  await driveToken();
  connect('me@example.com');
  expect(await driveToken()).toBe('first');
  connect('other@example.com');
  expect(await driveToken()).toBe('second');
  expect(getToken).toHaveBeenLastCalledWith('other@example.com');
});

test('a token that Drive refused is not used again', async () => {
  await driveToken();
  expect(await forgetToken()).toBe(true);
  expect(CloudAccess.forgetDriveToken).toHaveBeenCalledWith('first');
  expect(await driveToken()).toBe('second');
});

test('without a token there is none to forget', async () => {
  expect(await forgetToken()).toBe(false);
  expect(CloudAccess.forgetDriveToken).not.toHaveBeenCalled();
});

test('no connection while asking for a token is not a refused account', async () => {
  getToken.mockReset().mockRejectedValue(Object.assign(new Error('x'), { code: 'ERR_OFFLINE' }));
  await expect(driveToken()).rejects.toMatchObject({ code: 'ERR_NETWORK_ERROR' });
});
