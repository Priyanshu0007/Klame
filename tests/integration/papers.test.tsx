import { fireEvent, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { shareAsync } from 'expo-sharing';
import { Alert, StyleSheet } from 'react-native';
import type { TestInstance } from 'test-renderer';

import { disk } from '@/files/test-file-system';
import { doc } from '@/store/test-fixtures';

import { currentTab, pressAlert, renderApp } from '../support/render-app';

const button = (name: string | RegExp) => currentTab().getByRole('button', { name });
const bill = doc('bill', { name: 'Water bill', folderId: 'invoices' });

async function openBill() {
  const user = userEvent.setup();
  await renderApp({ url: '/folder/invoices', documents: [bill] });
  await user.press(button(/^Water bill/));
  expect(screen).toHavePathname('/document/bill');
  return user;
}

test('opens a paper from its folder and goes back', async () => {
  const user = await openBill();
  expect(currentTab().getByRole('header', { name: 'Water bill' })).toBeOnTheScreen();
  expect(currentTab().getByText('Added 1 Jan 1970, 1 KB, in Invoices')).toBeOnTheScreen();
  await user.press(button('Back'));
  expect(screen).toHavePathname('/folder/invoices');
});

test('renames a paper', async () => {
  const user = await openBill();
  await user.press(button('More'));
  await user.press(button('Rename'));
  const name = currentTab().getByLabelText('File name');
  await user.clear(name);
  expect(button('Save')).toBeDisabled();
  await user.type(name, 'March bill');
  await user.press(button('Save'));
  expect(currentTab().getByRole('header', { name: 'March bill' })).toBeOnTheScreen();
});

test('moves a paper to another folder', async () => {
  const user = await openBill();
  await user.press(button('Move to another folder'));
  await user.press(button(/^Receipts/));
  expect(currentTab().getByText(/, in Receipts$/)).toBeOnTheScreen();
});

test('moves a paper to a folder that is made on the way', async () => {
  const user = await openBill();
  await user.press(button('Move to another folder'));
  await user.press(button('New folder'));
  await user.type(currentTab().getByLabelText('Folder name'), 'Taxes');
  await user.press(button('Create folder'));
  expect(currentTab().getByText(/, in Taxes$/)).toBeOnTheScreen();
});

test('deletes a paper, but only when told twice', async () => {
  const user = await openBill();
  await user.press(button('More'));
  await user.press(button('Delete'));
  expect(Alert.alert).toHaveBeenCalledWith(
    'Delete “Water bill”?',
    'There is no other copy in Klame. This cannot be undone.',
    expect.anything(),
    expect.anything()
  );
  await pressAlert('Cancel');
  expect(currentTab().getByRole('header', { name: 'Water bill' })).toBeOnTheScreen();

  await user.press(button('More'));
  await user.press(button('Delete'));
  await pressAlert('Delete');
  expect(await currentTab().findByText('No files here yet')).toBeOnTheScreen();
  expect(screen).toHavePathname('/folder/invoices');
});

test('shares a paper', async () => {
  const user = await openBill();
  await user.press(button('Share'));
  await waitFor(() =>
    expect(shareAsync).toHaveBeenCalledWith(expect.stringMatching(/Water bill\.pdf$/), expect.anything())
  );
});

test('says so when a paper cannot be shared', async () => {
  const user = await openBill();
  jest.mocked(shareAsync).mockRejectedValueOnce(new Error('No space'));
  await user.press(button('Share'));
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith('Could not share this file', expect.any(String))
  );
});

test('a paper whose file is gone can only be removed', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/folder/invoices', documents: [bill] });
  disk.clear();
  await user.press(button(/^Water bill/));
  expect(currentTab().getByText('This file is no longer on this phone')).toBeOnTheScreen();
  expect(currentTab().queryByRole('button', { name: 'Share' })).toBeNull();
  await user.press(button('Remove from Klame'));
  expect(await currentTab().findByText('No files here yet')).toBeOnTheScreen();
});

test('reads a paper on the whole screen', async () => {
  const user = await openBill();
  await user.press(button('Read full screen'));
  expect(screen).toHavePathname('/document/read/bill');
  expect(currentTab().getByRole('header', { name: 'Water bill' })).toBeOnTheScreen();
  await user.press(button('Close'));
  await waitFor(() => expect(screen).toHavePathname('/document/bill'));
});

test('a paper with more pages says which one is open', async () => {
  await renderApp({ url: '/document/bill', documents: [{ ...bill, pageCount: 3 }] });
  expect(currentTab().getByText('1 of 3')).toBeOnTheScreen();
});

test('a row can be moved and deleted without swiping it', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/folder/invoices', documents: [bill, doc('letter', { name: 'Letter', folderId: 'invoices' })] });
  const act = (name: RegExp, actionName: string) =>
    fireEvent(button(name), 'accessibilityAction', { nativeEvent: { actionName } });

  await act(/^Water bill/, 'move');
  await user.press(button(/^Receipts/));
  expect(currentTab().queryByRole('button', { name: /^Water bill/ })).toBeNull();
  expect(currentTab().getByText('1 file')).toBeOnTheScreen();

  await act(/^Letter/, 'delete');
  await pressAlert('Delete');
  expect(currentTab().getByText('No files here yet')).toBeOnTheScreen();
});

/** The papers from top to bottom. The list reuses its rows, so their order in the tree says nothing. */
const listed = () =>
  currentTab()
    .getAllByRole('button', { name: /KB$/ })
    .map((row) => ({ name: within(row).getAllByText(/./)[0].props.children, top: topOf(row) }))
    .sort((a, b) => a.top - b.top)
    .map((row) => row.name);

function topOf(row: TestInstance): number {
  const { position, top } = StyleSheet.flatten(row.props.style) ?? {};
  if (position === 'absolute' && typeof top === 'number') return top;
  if (!row.parent) throw new Error('This row has no place in a list.');
  return topOf(row.parent);
}

test('sorts a folder, and only that one', async () => {
  const user = userEvent.setup();
  const inOrder = ['Phone', 'Rent', 'Gas'];
  await renderApp({
    documents: inOrder.flatMap((name, day) => [
      doc(name, { folderId: 'invoices', addedAt: 100 - day }),
      doc(`${name} receipt`, { folderId: 'receipts', addedAt: 100 - day }),
    ]),
  });
  await user.press(button('Invoices, 3 files'));
  expect(listed()).toEqual(['Phone', 'Rent', 'Gas']);
  await user.press(button('Sorted by Newest first. Change'));
  await user.press(button('Name, A to Z'));
  expect(listed()).toEqual(['Gas', 'Phone', 'Rent']);

  await user.press(button('Back'));
  await user.press(button('Receipts, 3 files'));
  expect(listed()).toEqual(['Phone receipt', 'Rent receipt', 'Gas receipt']);
});
