import type { RootState } from './root';
import { defaultSettings, type SettingsState } from './settings-slice';
import { noSync, type SyncState } from './sync-slice';
import type { VaultState } from './vault-slice';

export type KeyValueStorage = {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
};

const STATE_KEY = 'vault:v1';
const UNREADABLE_KEY = 'vault:unreadable';

/** Leaves out scanned pages that are not saved yet, because their pictures do not outlive the app. */
export function saveState(storage: KeyValueStorage, { vault, settings, sync }: RootState) {
  storage.set(STATE_KEY, JSON.stringify({ vault, settings, sync }));
}

/**
 * Unreadable data is set aside rather than overwritten, so it can still be recovered.
 * `hasFiles` says whether any document files are stored, which a true first launch never has.
 */
export function loadState(storage: KeyValueStorage, hasFiles: boolean): Partial<RootState> {
  const raw = storage.getString(STATE_KEY);
  if (raw === undefined) {
    if (hasFiles) storage.set(UNREADABLE_KEY, '');
    return {};
  }
  try {
    const saved: unknown = JSON.parse(raw);
    if (isRecord(saved) && isVault(saved.vault)) {
      return {
        vault: saved.vault,
        settings: readSettings(saved.settings),
        sync: readSync(saved.sync),
      };
    }
  } catch {
    // Falls through to the same handling as valid JSON of the wrong shape.
  }
  storage.set(UNREADABLE_KEY, raw);
  return {};
}

/**
 * True from the moment records could not be read until everything is deleted. Until then, a stored
 * file without a record may be someone's only copy of a paper, not a leftover.
 */
export const recordsWereLost = (storage: KeyValueStorage) =>
  storage.getString(UNREADABLE_KEY) !== undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isVault(value: unknown): value is VaultState {
  const hasIds = (list: unknown) =>
    Array.isArray(list) && list.every((item) => isRecord(item) && typeof item.id === 'string');
  return isRecord(value) && hasIds(value.folders) && hasIds(value.documents);
}

function readSettings(value: unknown): SettingsState {
  const { theme, defaultSort, autoCapture, autoSync } = (isRecord(value) ? value : {}) as Partial<SettingsState>;
  return {
    theme: theme && ['system', 'light', 'dark'].includes(theme) ? theme : defaultSettings.theme,
    defaultSort:
      defaultSort && ['newest', 'oldest', 'name', 'largest'].includes(defaultSort)
        ? defaultSort
        : defaultSettings.defaultSort,
    autoCapture: typeof autoCapture === 'boolean' ? autoCapture : defaultSettings.autoCapture,
    autoSync: typeof autoSync === 'boolean' ? autoSync : defaultSettings.autoSync,
  };
}

/** Anything odd turns sync off and forgets the versions. The papers themselves are not touched. */
function readSync(value: unknown): SyncState {
  if (!isRecord(value) || !isRecord(value.versions)) return noSync;
  const known = Object.values(value.versions).every((v) => isRecord(v) && typeof v.stamp === 'string');
  if (!known) return noSync;
  const { on, account, versions, erasedAt, syncedAt } = value as Partial<SyncState>;
  return {
    on: on === true && typeof account === 'string',
    account: typeof account === 'string' ? account : null,
    versions: versions ?? {},
    erasedAt: typeof erasedAt === 'number' ? erasedAt : 0,
    syncedAt: typeof syncedAt === 'number' ? syncedAt : null,
  };
}
