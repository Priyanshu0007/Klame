import { Paths } from 'expo-file-system';
import { CloudStorage, CloudStorageError, CloudStorageErrorCode } from 'react-native-cloud-storage';

import { cloud } from './cloud';

jest.mock('cloud-access', () => ({ __esModule: true, default: {} }));
jest.mock('@/files/vault-files', () => ({ fileUri: (path: string) => path, syncFolder: 'sync' }));
const mockDownload = jest.fn();
const mockMove = jest.fn();
jest.mock('expo-file-system', () => ({
  Directory: jest.fn(() => ({ exists: false, create: () => {} })),
  File: jest.fn(() => ({ size: 10, uri: 'copy', move: mockMove })),
  Paths: { availableDiskSpace: 1000, basename: (path: string) => path },
}));
jest.mock('react-native-cloud-storage', () => ({
  CloudStorage: jest.fn(() => ({
    readdir: jest.fn(),
    readFile: jest.fn(),
    writeFile: jest.fn(),
    uploadFile: jest.fn(),
    unlink: jest.fn(),
    downloadFile: (...args: unknown[]) => mockDownload(...args),
  })),
  CloudStorageError: class extends Error {
    constructor(message: string, code: string) {
      super(message);
      Object.assign(this, { code });
    }
  },
  CloudStorageErrorCode: {
    WRITE_ERROR: 'ERR_WRITE_ERROR',
    FILE_NOT_FOUND: 'ERR_FILE_NOT_FOUND',
    NETWORK_ERROR: 'ERR_NETWORK_ERROR',
  },
  CloudStorageProvider: {},
  CloudStorageScope: {},
}));

const paper = { id: '1', file: 'files/1.pdf', size: 10 };
const writeError = () => new CloudStorageError('Write error', CloudStorageErrorCode.WRITE_ERROR);

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.replaceProperty(Paths, 'availableDiskSpace', 1000);
  mockDownload.mockReset().mockResolvedValue(undefined);
  mockMove.mockReset().mockResolvedValue(undefined);
});

test('a whole paper is put in its place', async () => {
  await cloud.download('paper.1.up.pdf', paper);
  expect(mockMove).toHaveBeenCalledTimes(1);
});

test('a connection that drops during a download does not mean that the phone is full', async () => {
  // Android reports it as a write error, the same as a full phone.
  mockDownload.mockRejectedValue(writeError());
  await expect(cloud.download('paper.1.up.pdf', paper)).rejects.toMatchObject({ problem: 'other' });
});

test('a phone without room for the paper is full', async () => {
  jest.replaceProperty(Paths, 'availableDiskSpace', 3);
  mockDownload.mockRejectedValue(writeError());
  await expect(cloud.download('paper.1.up.pdf', paper)).rejects.toMatchObject({ problem: 'phoneFull' });
});

test('a paper that arrives after sync was stopped is not kept', async () => {
  const stopper = new AbortController();
  mockDownload.mockImplementation(async () => stopper.abort());
  await expect(cloud.download('paper.1.up.pdf', paper, stopper.signal)).rejects.toThrow();
  expect(mockMove).not.toHaveBeenCalled();
});

/** The one that `cloud` made for itself. */
const storage: jest.Mocked<CloudStorage> = jest.mocked(CloudStorage).mock.results[0].value;
const failure = (code: string) => new CloudStorageError('x', code as CloudStorageErrorCode);

test('a file that is already gone from the cloud counts as removed', async () => {
  storage.unlink.mockRejectedValue(failure('ERR_FILE_NOT_FOUND'));
  await expect(cloud.remove('paper.1.up.pdf')).resolves.toBeUndefined();
});

test('a file that could not be removed says why', async () => {
  storage.unlink.mockRejectedValue(failure('ERR_NETWORK_ERROR'));
  await expect(cloud.remove('paper.1.up.pdf')).rejects.toMatchObject({ problem: 'offline' });
});

test.each([
  ['listing', storage.readdir, () => cloud.list()],
  ['reading', storage.readFile, () => cloud.read('a')],
  ['writing', storage.writeFile, () => cloud.write('a', 'text')],
  ['uploading', storage.uploadFile, () => cloud.upload('a', { ...paper, mimeType: 'application/pdf' })],
])('%s without a connection says so', async (_, call, work) => {
  call.mockRejectedValue(failure('ERR_NETWORK_ERROR'));
  await expect(work()).rejects.toMatchObject({ problem: 'offline' });
});
