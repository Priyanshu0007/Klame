import type { NotificationRequestInput, NotificationResponse } from 'expo-notifications';

type Permission = { granted: boolean; canAskAgain: boolean };
type Listener = (response: NotificationResponse) => void;

const allowed: Permission = { granted: true, canAskAgain: true };

/** Stands in for the part of the phone that keeps and shows notifications. */
export const phone = {
  scheduled: [] as NotificationRequestInput[],
  permission: allowed,
  /** What the user says when they are asked. */
  answer: allowed,
  timesAsked: 0,
  /** What was tapped while the app was closed. */
  tapped: null as NotificationResponse | null,
  /** Scheduling waits for this. */
  busy: Promise.resolve(),
  reset() {
    Object.assign(phone, {
      scheduled: [],
      permission: allowed,
      answer: allowed,
      timesAsked: 0,
      tapped: null,
      busy: Promise.resolve(),
    });
  },
  /** Taps a notification while the app is open. */
  tap(response: NotificationResponse) {
    phone.tapped = response;
    for (const listener of listeners) listener(response);
  },
};

const listeners = new Set<Listener>();
const channels = new Set<string>();

export const SchedulableTriggerInputTypes = { DATE: 'date' };
export const AndroidImportance = { DEFAULT: 5 };

export const getPermissionsAsync = async () => phone.permission;
export async function requestPermissionsAsync() {
  phone.timesAsked += 1;
  phone.permission = phone.answer;
  return phone.permission;
}
export const setNotificationChannelAsync = async (id: string) => void channels.add(id);
export const cancelAllScheduledNotificationsAsync = async () => void (phone.scheduled = []);
export async function scheduleNotificationAsync(request: NotificationRequestInput) {
  await phone.busy;
  const { trigger } = request;
  // Android shows nothing that belongs to an unknown channel.
  if (!trigger || !('channelId' in trigger) || !channels.has(trigger.channelId!)) throw new Error('No channel');
  phone.scheduled.push(request);
  return request.identifier;
}
export const addNotificationResponseReceivedListener = (listener: Listener) => {
  listeners.add(listener);
  return { remove: () => void listeners.delete(listener) };
};
export const getLastNotificationResponse = () => phone.tapped;
export const clearLastNotificationResponse = () => void (phone.tapped = null);
