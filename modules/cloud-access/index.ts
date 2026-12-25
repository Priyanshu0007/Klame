import { requireOptionalNativeModule } from 'expo';

type GoogleAccess = {
  /** Shows Google's own screens. Returns a token, or null when the person closed them. */
  askForDrive(): Promise<string | null>;
  /** Shows nothing. Null when the person has to be asked again. */
  getDriveToken(email: string): Promise<string | null>;
  /** For a token that Drive no longer takes, so that the next one is new. */
  forgetDriveToken(token: string): Promise<void>;
};

type ICloudAccess = {
  /** Stands for the account without naming it. Null when nobody is signed in to iCloud. */
  getICloudAccount(): Promise<string | null>;
  isICloudAccount(account: string): Promise<boolean>;
  /** Files are handed to iCloud at once, but it sends them in its own time. */
  getICloudUploads(): Promise<{ waiting: number; full: boolean }>;
};

/** Each platform has its own half. Android's calls fail with `ERR_OFFLINE` when there is no connection. */
export default requireOptionalNativeModule<GoogleAccess & ICloudAccess>('CloudAccess')!;
