import { fireEvent, userEvent } from '@testing-library/react-native';

import { doc } from '@/store/test-fixtures';

import { currentTab, renderApp } from '../support/render-app';

const button = (name: string | RegExp) => currentTab().getByRole('button', { name });
const DAY = 24 * 60 * 60 * 1000;

test('without any papers, says what will be here', async () => {
  await renderApp({ url: '/recent' });
  expect(currentTab().getByText('Nothing recent')).toBeOnTheScreen();
});

test('groups papers by when they were last used', async () => {
  const now = Date.now();
  await renderApp({
    url: '/recent',
    documents: [
      doc('New', { folderId: 'invoices', addedAt: now }),
      doc('Opened again', { folderId: 'invoices', addedAt: now - 90 * DAY, openedAt: now }),
      doc('Forgotten', { folderId: 'invoices', addedAt: now - 90 * DAY }),
    ],
  });
  expect(currentTab().getByText('Today')).toBeOnTheScreen();
  expect(currentTab().getByText('Earlier')).toBeOnTheScreen();
  // The ones of today are shown as large pages, named after the paper alone.
  expect(button('New')).toBeOnTheScreen();
  expect(button('Opened again')).toBeOnTheScreen();
  expect(button('Forgotten Invoices')).toBeOnTheScreen();
});

test('opens a paper, and moves one that is held', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/recent', documents: [doc('Bill', { folderId: 'invoices', addedAt: Date.now() })] });
  await user.longPress(button('Bill'));
  await user.press(button(/^Receipts/));
  expect(currentTab().getByText('Receipts')).toBeOnTheScreen();

  await fireEvent(button('Bill'), 'accessibilityAction', { nativeEvent: { actionName: 'move' } });
  expect(currentTab().getByRole('header', { name: 'Move to' })).toBeOnTheScreen();
  await user.press(button(/^Invoices/));

  await user.press(button('Bill'));
  expect(currentTab().getByRole('header', { name: 'Bill' })).toBeOnTheScreen();
});
