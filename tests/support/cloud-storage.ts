import { File } from '@/files/test-file-system';

/** Stands in for react-native-cloud-storage, with a cloud that only exists in memory. */
export const inCloud = new Map<string, string>();

export class CloudStorage {
  readdir = async () => [...inCloud.keys()];
  readFile = async (name: string) => inCloud.get(name) ?? '';
  writeFile = async (name: string, text: string) => void inCloud.set(name, text);
  uploadFile = async (name: string, uri: string) => {
    if (!new File(uri).exists) throw new Error(`There is no file at ${uri}`);
    inCloud.set(name, uri);
  };
  unlink = async (name: string) => void inCloud.delete(name);
}

export class CloudStorageError extends Error {
  constructor(message: string, code: string) {
    super(message);
    Object.assign(this, { code });
  }
}
export const CloudStorageErrorCode = {
  FILE_NOT_FOUND: 'ERR_FILE_NOT_FOUND',
  NETWORK_ERROR: 'ERR_NETWORK_ERROR',
};
export const CloudStorageProvider = {};
export const CloudStorageScope = {};
