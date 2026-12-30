import { fireEvent, screen, userEvent } from '@testing-library/react-native';

import { doc } from '@/store/test-fixtures';

import { currentTab, renderApp } from '../../support/render-app';

const button = (name: string | RegExp) => currentTab().getByRole('button', { name });
const tab = (name: string) => currentTab().getByRole('tab', { name });
const field = () => currentTab().getByLabelText('File or folder name');
/** As a screen reader does it. Fingers drag the pill, which only a real phone can test. */
const activate = (name: string) => fireEvent(tab(name), 'click');
const documents = [doc('1', { name: 'Water bill', folderId: 'invoices' })];

test('goes from tab to tab', async () => {
  await renderApp({ documents });
  expect(tab('Home')).toBeSelected();
  await activate('Settings');
  expect(screen).toHavePathname('/settings');
  expect(tab('Settings')).toBeSelected();
  expect(tab('Home')).not.toBeSelected();
});

test('the tab that is open goes back to its first screen', async () => {
  const user = userEvent.setup();
  await renderApp({ documents });
  await user.press(button('Invoices, 1 file'));
  expect(screen).toHavePathname('/folder/invoices');
  await activate('Home');
  expect(screen).toHavePathname('/');
});

test('a document has the whole screen, without the bar', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/folder/invoices', documents });
  expect(tab('Home')).toBeOnTheScreen();
  await user.press(button(/^Water bill/));
  expect(currentTab().getByRole('header', { name: 'Water bill' })).toBeOnTheScreen();
  expect(currentTab().queryByRole('tab')).toBeNull();
});

test('searches, and goes back to the tab it came from', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/recent', documents });
  await user.press(tab('Search'));
  expect(screen).toHavePathname('/search');
  await user.type(field(), 'water');
  expect(button(/^Water bill/)).toBeOnTheScreen();
  await user.press(button('Back to Recent'));
  expect(screen).toHavePathname('/recent');
});

test('clears what was typed', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/search', documents });
  expect(currentTab().queryByRole('button', { name: 'Clear text' })).toBeNull();
  await user.type(field(), 'water');
  await user.press(button('Clear text'));
  expect(field()).toHaveDisplayValue('');
  expect(currentTab().getByText('Find any file')).toBeOnTheScreen();
});

test('closing the search forgets it', async () => {
  const user = userEvent.setup();
  await renderApp({ documents });
  await user.press(tab('Search'));
  await user.type(field(), 'water');
  await user.press(button('Close search'));
  expect(screen).toHavePathname('/');
  await user.press(tab('Search'));
  expect(field()).toHaveDisplayValue('');
});

test('syncs with Google Drive here', async () => {
  await renderApp({ url: '/settings' });
  expect(currentTab().getByLabelText('Sync with Google Drive')).toBeOnTheScreen();
  expect(currentTab().getByText(/the same on all your Android phones/)).toBeOnTheScreen();
});
