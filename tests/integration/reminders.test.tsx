import { act, fireEvent, screen, userEvent } from '@testing-library/react-native';
import type { NotificationResponse } from 'expo-notifications';
import { AppState, Linking } from 'react-native';
import { createMMKV } from 'react-native-mmkv';

import type { PaperDetails } from '@/details/types';
import { store } from '@/store';
import { doc } from '@/store/test-fixtures';
import type { VaultDocument } from '@/store/types';
import { documentRemoved, folderRemoved, folderRestored, lineEdited } from '@/store/vault-slice';
import { deleteEverything } from '@/sync';

import { phone } from '../support/notifications';
import { currentTab, renderApp } from '../support/render-app';

const coveredUntil = (end: string): PaperDetails => ({
  kind: 'purchase',
  lines: { from: { value: 'Croma', sure: true }, end: { value: end, sure: true } },
});
const paper = (id: string, over: Partial<VaultDocument> = {}) =>
  doc(id, { name: `Invoice ${id}`, folderId: 'invoices', details: coveredUntil('2028-03-12'), ...over });

const titles = () => phone.scheduled.map(({ content }) => content.title);
/** Long enough for a change to reach the reminders. */
const settle = () => act(() => jest.advanceTimersByTimeAsync(3000));
const change = (action: Parameters<typeof store.dispatch>[0]) => act(async () => void store.dispatch(action));
const correctEnd = (value: string) => lineEdited({ id: 'phone', key: 'end', value });
const comeBack = () =>
  act(async () => {
    for (const [event, listener] of jest.mocked(AppState.addEventListener).mock.calls) {
      if (event === 'change') listener('active');
    }
  });
const reminderOf = (documentId: string) =>
  ({ notification: { request: { content: { data: { documentId } } } } }) as unknown as NotificationResponse;

// Always the last day of 2026, as the days on the papers do not move.
const ahead = new Date(2026, 11, 31, 12).getTime() - Date.now();
const realNow = Date.now.bind(Date);
beforeEach(() => {
  jest.spyOn(Date, 'now').mockImplementation(() => realNow() + ahead);
  jest.mocked(AppState.addEventListener).mockClear();
  // What the app remembers about having asked.
  createMMKV({ id: 'reminders' }).clearAll();
  phone.reset();
});

test('the phone is told when to remind, and of what', async () => {
  await renderApp({ documents: [paper('phone')] });
  await settle();
  expect(phone.scheduled).toEqual([
    {
      identifier: 'end-phone',
      content: {
        title: 'Warranty ends 12 Mar 2028',
        body: 'Croma, Invoice phone',
        sound: true,
        data: { documentId: 'phone' },
      },
      trigger: { type: 'date', date: new Date(2028, 1, 11, 10).getTime(), channelId: 'covers' },
    },
  ]);
});

test('correcting the end leaves only the new reminder', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/document/phone?details=1', documents: [paper('phone')] });
  await user.press(await currentTab().findByRole('button', { name: 'Covered until, 12 Mar 2028' }));
  await fireEvent.changeText(currentTab().getByLabelText('Day'), '2028-04-12');
  await user.press(currentTab().getByRole('button', { name: 'Save' }));
  await settle();
  expect(titles()).toEqual(['Warranty ends 12 Apr 2028']);
});

test('a paper that is deleted takes its reminder with it', async () => {
  await renderApp({ documents: [paper('phone'), paper('laptop')] });
  await change(documentRemoved('phone'));
  await settle();
  expect(phone.scheduled.map(({ identifier }) => identifier)).toEqual(['end-laptop']);
});

test('undoing the deletion of a folder brings the reminders back', async () => {
  const document = paper('phone');
  await renderApp({ documents: [document] });
  const index = store.getState().vault.folders.findIndex(({ id }) => id === 'invoices');
  const folder = store.getState().vault.folders[index];
  await change(folderRemoved({ id: 'invoices' }));
  await settle();
  expect(phone.scheduled).toEqual([]);
  await change(folderRestored({ folder, index, documents: [document] }));
  await settle();
  expect(phone.scheduled).toHaveLength(1);
});

test('deleting everything leaves none', async () => {
  await renderApp({ documents: [paper('phone')] });
  await settle();
  expect(phone.scheduled).toHaveLength(1);
  await act(async () => deleteEverything(false));
  await settle();
  expect(phone.scheduled).toEqual([]);
});

test('changes in a row end with the latest, also during the work itself', async () => {
  await renderApp({ documents: [paper('phone')] });
  await settle();
  let finish = () => {};
  phone.busy = new Promise((resolve) => (finish = resolve));
  await change(correctEnd('2028-05-01'));
  await settle();
  await change(correctEnd('2028-06-01'));
  await settle();
  await change(correctEnd('2028-07-01'));
  await settle();
  await act(async () => finish());
  await settle();
  expect(titles()).toEqual(['Warranty ends 1 Jul 2028']);
});

test('when the phone cannot be reached, it is tried again when the app opens', async () => {
  phone.busy = Promise.reject(new Error('no answer'));
  await renderApp({ documents: [paper('phone')] });
  await settle();
  expect(phone.scheduled).toEqual([]);
  phone.busy = Promise.resolve();
  await comeBack();
  expect(phone.scheduled).toHaveLength(1);
});

describe('before the user has allowed it', () => {
  const open = { url: '/document/phone?details=1' };
  const isOff = () => currentTab().queryByText('Reminders are off') !== null;

  beforeEach(() => {
    phone.permission = { granted: false, canAskAgain: true };
  });

  test('they are asked once there is something to remind of', async () => {
    await renderApp({ documents: [paper('phone', { details: coveredUntil('2026-01-01') })] });
    await settle();
    expect(phone.timesAsked).toBe(0);
    await change(correctEnd('2028-03-12'));
    await settle();
    expect(phone.timesAsked).toBe(1);
    expect(phone.scheduled).toHaveLength(1);
  });

  test('a refusal is final, and the paper says how to change it', async () => {
    // Android would let an app ask a second time.
    phone.answer = { granted: false, canAskAgain: true };
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const user = userEvent.setup();
    await renderApp({ ...open, documents: [paper('phone')] });
    await settle();
    await change(correctEnd('2028-04-12'));
    await settle();
    expect(phone.timesAsked).toBe(1);
    expect(phone.scheduled).toEqual([]);
    expect(isOff()).toBe(true);
    await user.press(currentTab().getByRole('button', { name: 'Open Settings' }));
    expect(openSettings).toHaveBeenCalled();

    phone.permission = { granted: true, canAskAgain: true };
    await comeBack();
    expect(isOff()).toBe(false);
    expect(phone.scheduled).toHaveLength(1);
  });

  test('turned off in the phone’s settings, it is not asked at all', async () => {
    phone.permission = { granted: false, canAskAgain: false };
    await renderApp({ ...open, documents: [paper('phone')] });
    await settle();
    expect(phone.timesAsked).toBe(0);
    expect(isOff()).toBe(true);
  });

  test('a paper that nothing would be said about does not mention it', async () => {
    phone.permission = { granted: false, canAskAgain: false };
    await renderApp({ ...open, documents: [paper('phone', { details: coveredUntil('2026-01-01') })] });
    await settle();
    expect(currentTab().getByText('Product purchase')).toBeOnTheScreen();
    expect(isOff()).toBe(false);
  });
});

describe('tapping a reminder', () => {
  test('opens its paper with what it says', async () => {
    await renderApp({ url: '/settings', documents: [paper('phone')] });
    await act(async () => phone.tap(reminderOf('phone')));
    await settle();
    expect(screen).toHavePathname('/document/phone');
    expect(currentTab().getByRole('header', { name: 'Product purchase' })).toBeOnTheScreen();
  });

  test('opens its paper when that starts the app, once', async () => {
    phone.tapped = reminderOf('phone');
    await renderApp({ documents: [paper('phone')] });
    await settle();
    expect(screen).toHavePathname('/document/phone');
    expect(currentTab().getByRole('header', { name: 'Product purchase' })).toBeOnTheScreen();
    expect(phone.tapped).toBeNull();
  });

  test('opens Home when the paper is gone', async () => {
    await renderApp({ url: '/settings', documents: [] });
    await act(async () => phone.tap(reminderOf('phone')));
    expect(screen).toHavePathname('/');
  });
});
