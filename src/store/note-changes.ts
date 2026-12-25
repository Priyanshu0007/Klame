import type { Middleware } from '@reduxjs/toolkit';

import { changedKeys, newStamp, type Versions } from '@/sync/versions';

import type { RootState } from './root';
import { itemsChanged } from './sync-slice';
import { vaultSynced } from './vault-slice';

/** Gives every folder and paper that changes a new version, whichever action changed it. */
export const noteChanges =
  (now: () => number = Date.now): Middleware<object, RootState> =>
  ({ getState, dispatch }) =>
  (next) =>
  (action) => {
    const before = getState().vault;
    const result = next(action);
    const { vault, sync } = getState();
    // What came from the cloud has its version already.
    if (vault === before || vaultSynced.match(action)) return result;

    const changes = changedKeys(before, vault);
    if (changes.length > 0) {
      const versions: Versions = {};
      for (const { key, deleted } of changes) {
        const stamp = newStamp(now(), sync.versions[key]?.stamp);
        versions[key] = deleted ? { stamp, deleted } : { stamp };
      }
      dispatch(itemsChanged(versions));
    }
    return result;
  };
