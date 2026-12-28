import type { SyncStatus } from '@/store/sync-status-slice';

import { describeSync } from './sync-status';

const on = { on: true, cloudName: 'Google Drive', isApple: false };
const syncNow = { label: 'Sync now', does: 'sync' };
const tryAgain = { label: 'Try again', does: 'sync' };
const askAgain = { label: 'Try again', does: 'signIn' };
const signIn = { label: 'Sign in', does: 'signIn' };

test.each<[SyncStatus, string, object | undefined]>([
  [{ kind: 'idle' }, 'Up to date', syncNow],
  [{ kind: 'syncing', done: 0, total: 0 }, 'Checking for changes', undefined],
  [{ kind: 'syncing', done: 3, total: 12 }, 'Syncing 3 of 12', undefined],
  [{ kind: 'sending', waiting: 1 }, 'Google Drive is still sending 1 file', undefined],
  [{ kind: 'incomplete', failed: 2 }, '2 files could not be synced yet', tryAgain],
  [{ kind: 'problem', problem: 'offline' }, 'No connection right now', tryAgain],
  [
    { kind: 'problem', problem: 'cloudFull' },
    'Google Drive is full. Make some room there first.',
    tryAgain,
  ],
  [{ kind: 'problem', problem: 'notSetUp' }, 'Klame is not set up for Google Drive yet', askAgain],
  [{ kind: 'problem', problem: 'signIn' }, 'Google wants you to sign in again', signIn],
])('%j', (status, text, action) => {
  expect(describeSync(status, on)).toEqual({ text, action });
});

test('while it is off, it says what it does, or why it could not be turned on', () => {
  const off = { ...on, on: false };
  expect(describeSync({ kind: 'idle' }, off)).toEqual({
    text: 'Keeps your papers in Google Drive too, and the same on all your Android phones.',
    action: undefined,
  });
  expect(describeSync({ kind: 'problem', problem: 'offline' }, off)).toEqual({
    text: 'No connection right now',
    action: undefined,
  });
});

test('an iPhone without iCloud is told where to sign in', () => {
  const iPhone = { on: false, cloudName: 'iCloud', isApple: true };
  expect(describeSync({ kind: 'problem', problem: 'signIn' }, iPhone).text).toBe(
    'Sign in to iCloud in the Settings app first, and turn on iCloud Drive.'
  );
});

test('an iPhone that lost its iCloud account can only try again, as the app cannot sign in there', () => {
  const iPhone = { on: true, cloudName: 'iCloud', isApple: true };
  expect(describeSync({ kind: 'problem', problem: 'signIn' }, iPhone).action).toEqual(tryAgain);
});
