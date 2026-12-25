import type { SyncStatus } from '@/store/sync-status-slice';

import { describeSync } from './sync-status';

const on = { on: true, cloudName: 'Google Drive', isApple: false };

test.each<[SyncStatus, string, string | undefined]>([
  [{ kind: 'idle' }, 'Up to date', 'Sync now'],
  [{ kind: 'syncing', done: 0, total: 0 }, 'Checking for changes', undefined],
  [{ kind: 'syncing', done: 3, total: 12 }, 'Syncing 3 of 12', undefined],
  [{ kind: 'sending', waiting: 1 }, 'Google Drive is still sending 1 file', undefined],
  [{ kind: 'incomplete', failed: 2 }, '2 files could not be synced yet', 'Try again'],
  [{ kind: 'problem', problem: 'offline' }, 'No connection right now', 'Try again'],
  [
    { kind: 'problem', problem: 'cloudFull' },
    'Google Drive is full. Make some room there first.',
    'Try again',
  ],
  [{ kind: 'problem', problem: 'notSetUp' }, 'Klame is not set up for Google Drive yet', 'Try again'],
  [{ kind: 'problem', problem: 'signIn' }, 'Google wants you to sign in again', 'Sign in'],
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
