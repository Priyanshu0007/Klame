import { act, screen, within } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Alert, type AlertButton } from 'react-native';

import { disk } from '@/files/test-file-system';
import { store } from '@/store';
import {
  autoCaptureSet,
  autoSyncSet,
  defaultSettings,
  defaultSortSet,
  themeSet,
  type SettingsState,
} from '@/store/settings-slice';
import { scanCleared } from '@/store/scan-slice';
import { syncForgotten } from '@/store/sync-slice';
import type { VaultDocument } from '@/store/types';
import { vaultCleared, vaultSynced } from '@/store/vault-slice';

type Options = {
  url?: string;
  /** Papers that are in the vault already, next to the four starter folders. Their files are stored. */
  documents?: VaultDocument[];
  settings?: Partial<SettingsState>;
};

/** Opens the whole app, from its real routes, as someone finds it who has these papers. */
export async function renderApp({ url = '/', documents = [], settings }: Options = {}) {
  jest.spyOn(Alert, 'alert').mockClear().mockImplementation(() => {});
  setUpVault(documents, { ...defaultSettings, ...settings });
  const app = renderRouter('./src/app', { initialUrl: url });
  await app;
  return app;
}

function setUpVault(documents: VaultDocument[], settings: SettingsState) {
  disk.clear();
  for (const { file, size } of documents) disk.files.set(`app/Documents/${file}`, size);
  store.dispatch(vaultCleared());
  const { folders } = store.getState().vault;
  store.dispatch(vaultSynced({ folders, documents, versions: {} }));
  store.dispatch(scanCleared());
  store.dispatch(syncForgotten());
  store.dispatch(themeSet(settings.theme));
  store.dispatch(defaultSortSet(settings.defaultSort));
  store.dispatch(autoCaptureSet(settings.autoCapture));
  store.dispatch(autoSyncSet(settings.autoSync));
}

/**
 * Looks only at the tab that is showing. All four are mounted at once, so a paper on Recent would
 * otherwise be found by a test about Search.
 */
export function currentTab() {
  const showing = screen.container.queryAll(
    (element) => element.type === 'RNSTabsScreenIOS' && element.props.pointerEvents === 'box-none'
  );
  if (showing.length !== 1) throw new Error(`Expected one tab to be showing, but found ${showing.length}.`);
  return within(showing[0]);
}

/** Presses a button of the question that is open. */
export async function pressAlert(text: string) {
  const buttons: AlertButton[] = jest.mocked(Alert.alert).mock.lastCall?.[2] ?? [];
  const button = buttons.find((option) => option.text === text);
  if (!button) {
    throw new Error(`No question with “${text}” is open. Its buttons: ${buttons.map((b) => b.text).join(', ')}`);
  }
  await act(async () => button.onPress?.());
}
