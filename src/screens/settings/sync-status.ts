import type { SyncProblem, SyncStatus } from '@/store/sync-status-slice';
import { countLabel, formatMoment } from '@/utils/format';

type Where = {
  on: boolean;
  autoSync: boolean;
  syncedAt: number | null;
  cloudName: string;
  isApple: boolean;
};

type Action = { label: string; does: 'sync' | 'signIn' };

const syncNow: Action = { label: 'Sync now', does: 'sync' };
const tryAgain: Action = { label: 'Try again', does: 'sync' };
/** Google has to be asked, as a sync alone does not find out that the app is set up by now. */
const askAgain: Action = { label: 'Try again', does: 'signIn' };
const signIn: Action = { label: 'Sign in', does: 'signIn' };

const googleActions: Partial<Record<SyncProblem, Action>> = { signIn, notSetUp: askAgain };

/** What the Sync card says, and the one thing to do about it. */
export function describeSync(
  status: SyncStatus,
  { on, autoSync, syncedAt, cloudName, isApple }: Where
): { text: string; action: Action | undefined } {
  if (status.kind === 'problem') {
    // On an iPhone, signing in happens in the Settings app.
    const again = (!isApple && googleActions[status.problem]) || tryAgain;
    // While it is off, the switch is what tries again.
    return { text: problemText(status.problem, cloudName, isApple), action: on ? again : undefined };
  }
  if (!on) {
    const phones = isApple ? 'iPhones' : 'Android phones';
    return {
      text: `Keeps your papers in ${cloudName} too, and the same on all your ${phones}.`,
      action: undefined,
    };
  }
  switch (status.kind) {
    case 'idle':
      return { text: autoSync ? 'Up to date' : lastSynced(syncedAt), action: syncNow };
    case 'syncing':
      return {
        text: status.total > 0 ? `Syncing ${status.done} of ${status.total}` : 'Checking for changes',
        action: undefined,
      };
    case 'sending':
      return {
        text: `${cloudName} is still sending ${countLabel(status.waiting, 'file')}`,
        action: undefined,
      };
    case 'incomplete':
      return {
        text: `${countLabel(status.failed, 'file')} could not be synced yet`,
        action: tryAgain,
      };
  }
}

/** Without syncing by itself, the app cannot say that it is up to date. */
const lastSynced = (at: number | null) =>
  at === null ? 'Press “Sync now” to sync your papers' : `Last synced ${formatMoment(at)}`;

function problemText(problem: SyncProblem, cloudName: string, isApple: boolean) {
  switch (problem) {
    case 'offline':
      return 'No connection right now';
    case 'cloudFull':
      return `${cloudName} is full. Make some room there first.`;
    case 'phoneFull':
      return 'This phone is full. Make some room first.';
    case 'signIn':
      return isApple
        ? 'Sign in to iCloud in the Settings app first, and turn on iCloud Drive.'
        : 'Google wants you to sign in again';
    case 'accountChanged':
      return 'Sync is off, because this phone now uses another iCloud account.';
    case 'notSetUp':
      return `Klame is not set up for ${cloudName} yet`;
    case 'other':
      return `${cloudName} did not work this time`;
  }
}
