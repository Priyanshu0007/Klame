import CloudAccess from 'cloud-access';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import {
  CloudStorage,
  CloudStorageError,
  CloudStorageErrorCode,
  CloudStorageProvider,
  CloudStorageScope,
} from 'react-native-cloud-storage';

import { fileUri, syncFolder } from '@/files/vault-files';

import { problemOf } from './problem-of';
import { SyncError, type Cloud } from './sync-once';

export const cloudName = Platform.OS === 'ios' ? 'iCloud' : 'Google Drive';

const REQUEST_TIMEOUT = 30_000;
/** Asking Play services for every single request would take longer than some requests. */
const TOKEN_KEPT_FOR = 60_000;

let account = '';
let token: { value: string; at: number } | null = null;

/** The app's own space, which nobody sees in Drive or in the Files app. */
const scope = CloudStorageScope.AppData;
const storage =
  Platform.OS === 'ios'
    ? new CloudStorage(CloudStorageProvider.ICloud, { scope })
    : new CloudStorage(CloudStorageProvider.GoogleDrive, {
        scope,
        timeout: REQUEST_TIMEOUT,
        accessToken: driveToken,
      });

/** Which account to use from now on. */
export function connect(to: string) {
  if (account !== to) token = null;
  account = to;
}

async function driveToken() {
  if (token && Date.now() - token.at < TOKEN_KEPT_FOR) return token.value;
  try {
    const value = await CloudAccess.getDriveToken(account);
    token = value ? { value, at: Date.now() } : null;
    return value;
  } catch (error) {
    // Anything else would be taken for a refused account.
    if (problemOf(error) !== 'offline') throw error;
    throw new CloudStorageError('No connection', CloudStorageErrorCode.NETWORK_ERROR, error);
  }
}

/** Drive refused the token, for example because access was taken back. False when there was none. */
export async function forgetToken() {
  const refused = token?.value;
  token = null;
  if (refused) await CloudAccess.forgetDriveToken(refused);
  return refused !== undefined;
}

/** What iCloud still has to send. Null on Android, where a file is in Drive once it is uploaded. */
export const uploadsLeft = async () =>
  Platform.OS === 'ios' ? CloudAccess.getICloudUploads() : null;

export const cloud: Cloud = {
  list: () => reporting(storage.readdir('/')),
  read: (name) => reporting(storage.readFile(name)),
  write: (name, text) => reporting(storage.writeFile(name, text)),
  async remove(name) {
    try {
      await storage.unlink(name);
    } catch (error) {
      const gone =
        error instanceof CloudStorageError && error.code === CloudStorageErrorCode.FILE_NOT_FOUND;
      if (!gone) throw reported(error);
    }
  },
  upload: (name, { file, mimeType }) =>
    reporting(storage.uploadFile(name, fileUri(file), { mimeType })),
  async download(name, { id, file, size }, signal) {
    const folder = new Directory(syncFolder, id);
    const copy = new File(folder, Paths.basename(file));
    try {
      if (folder.exists) folder.delete();
      folder.create({ intermediates: true });
      await storage.downloadFile(name, copy.uri);
      if (copy.size !== size || signal?.aborted) throw new SyncError('other');
      await copy.move(new File(fileUri(file)), { overwrite: true });
    } catch (error) {
      // A write error does not tell: Android also gives one when the connection drops halfway.
      const phoneFull = Paths.availableDiskSpace < size;
      throw phoneFull ? new SyncError('phoneFull', error) : reported(error);
    } finally {
      if (folder.exists) folder.delete();
    }
  },
};

const reporting = <T,>(work: Promise<T>) =>
  work.catch((error: unknown): never => {
    throw reported(error);
  });

function reported(error: unknown) {
  if (__DEV__) console.warn('Sync:', error);
  return new SyncError(problemOf(error), error);
}
