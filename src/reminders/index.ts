import * as Notifications from 'expo-notifications';
import type { Href, ImperativeRouter } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { createMMKV } from 'react-native-mmkv';

import { onVaultChanged, store } from '@/store';
import type { VaultDocument } from '@/store/types';

import { remindersFor } from './plan';

/** Long enough that correcting a few lines in a row is one change. */
const AFTER_CHANGE = 1000;
const CHANNEL = 'covers';
const ASKED = 'asked';

const storage = createMMKV({ id: 'reminders' });

/** What the phone has, to leave it alone when a change was about something else. */
let onPhone: string | null = null;
let running = false;
let again = false;

/**
 * Keeps the phone's reminders in step with the papers, and opens the paper of one that is tapped.
 * They are worked out from the papers each time, so it does not matter what changed them.
 * The router is that of `useRouter`: the one to import does not work yet when a tap starts the app.
 */
export function startReminders(router: ImperativeRouter) {
  const openPaper = ({ notification }: Notifications.NotificationResponse) => {
    Notifications.clearLastNotificationResponse();
    const { documentId } = notification.request.content.data ?? {};
    const isKept = store.getState().vault.documents.some(({ id }) => id === documentId);
    router.navigate((isKept ? `/(home)/document/${documentId}?details=1` : '/(home)') as Href);
  };
  const taps = Notifications.addNotificationResponseReceivedListener(openPaper);
  // The tap that started the app came before anyone listened.
  const tapped = Notifications.getLastNotificationResponse();
  if (tapped) openPaper(tapped);

  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') void updateReminders();
  });
  const stopListening = onVaultChanged(AFTER_CHANGE, () => void updateReminders());
  void updateReminders();
  return () => {
    taps.remove();
    appState.remove();
    stopListening();
    onPhone = null;
  };
}

/** One at a time. Asked during a run, it runs once more after it, for what changed since. */
async function updateReminders() {
  again = true;
  if (running) return;
  running = true;
  while (again) {
    again = false;
    // The next change, or opening the app, tries again.
    await setReminders().catch(() => (onPhone = null));
  }
  running = false;
}

async function setReminders() {
  const planned = remindersFor(store.getState().vault.documents, Date.now());
  if (planned.length > 0) {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Warranties and policies',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const reminders = (await isAllowed(planned.length > 0)) ? planned : [];
  const wanted = JSON.stringify(reminders);
  if (wanted === onPhone) return;

  onPhone = null;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const { id, documentId, at, title, body } of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, sound: true, data: { documentId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  }
  onPhone = wanted;
}

/** Asks the user once, and not before there is something to remind them of. */
async function isAllowed(isNeeded: boolean) {
  let permission = await Notifications.getPermissionsAsync();
  // Android calls it refused before anyone was asked, and would ask again after a refusal.
  const canAsk = !permission.granted && permission.canAskAgain && !storage.getString(ASKED);
  if (canAsk && isNeeded && AppState.currentState === 'active') {
    permission = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
    storage.set(ASKED, 'yes');
  } else if (canAsk) {
    return false;
  }
  setOff(!permission.granted);
  return permission.granted;
}

let isOff = false;
const watchers = new Set<() => void>();

function setOff(off: boolean) {
  isOff = off;
  for (const notify of watchers) notify();
}

const watch = (notify: () => void) => {
  watchers.add(notify);
  return () => void watchers.delete(notify);
};

/** True when this paper would have had a reminder, if the user had not turned them off. */
export const useRemindersOff = (document: VaultDocument) =>
  useSyncExternalStore(watch, () => isOff && remindersFor([document], Date.now()).length > 0);
