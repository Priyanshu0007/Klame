import CloudAccess from 'cloud-access';
import { Platform } from 'react-native';

import { problemOf } from './problem-of';
import { SyncError } from './sync-once';

const ABOUT_ME = 'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)';
/** Android itself would wait for good, and the switch cannot be used meanwhile. */
const ANSWER_WITHIN = 15_000;

/** The account to sync with. Null when the person decided not to. */
export async function signIn(): Promise<string | null> {
  try {
    if (Platform.OS === 'ios') {
      const account = await CloudAccess.getICloudAccount();
      if (!account) throw new SyncError('signIn');
      return account;
    }
    const token = await CloudAccess.askForDrive();
    return token && (await emailOf(token));
  } catch (error) {
    if (__DEV__) console.warn('Sync:', error);
    throw new SyncError(problemOf(error), error);
  }
}

/** On Android the token is asked for by account, so it can only be the same one. */
export async function checkAccount(account: string): Promise<'same' | 'changed'> {
  if (Platform.OS !== 'ios' || (await CloudAccess.isICloudAccount(account))) return 'same';
  if (!(await CloudAccess.getICloudAccount())) throw new SyncError('signIn');
  return 'changed';
}

async function emailOf(token: string) {
  const { ok, text } = await askDrive(token).catch((error: unknown) => {
    throw new SyncError('offline', error);
  });
  if (!ok) {
    // The Drive API is not turned on in the Google Cloud console.
    throw new SyncError(text.includes('accessNotConfigured') ? 'notSetUp' : 'other', text);
  }
  const { user } = JSON.parse(text) as { user: { emailAddress: string } };
  return user.emailAddress;
}

async function askDrive(token: string) {
  const response = await fetch(ABOUT_ME, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(ANSWER_WITHIN),
  });
  return { ok: response.ok, text: await response.text() };
}
