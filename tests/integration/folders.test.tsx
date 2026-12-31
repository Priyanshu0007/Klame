import { act, screen, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { doc } from '@/store/test-fixtures';

import { currentTab, pressAlert, renderApp } from '../support/render-app';

const button = (name: string | RegExp) => currentTab().getByRole('button', { name });
const findButton = (name: string | RegExp) => currentTab().findByRole('button', { name });
/** Presses the button that ends it. The folder goes once the sheet has cleared the others. */
const andWait = async (press: Promise<unknown>) => {
  await press;
  await act(() => jest.advanceTimersByTimeAsync(300));
};
const bill = doc('Bill', { folderId: 'invoices' });

test('makes a folder, once it has a name', async () => {
  const user = userEvent.setup();
  await renderApp();
  await user.press(button('New folder'));
  const name = currentTab().getByLabelText('Folder name');
  expect(button('Create folder')).toBeDisabled();
  await user.type(name, '   ');
  expect(button('Create folder')).toBeDisabled();

  await user.type(name, 'Taxes ');
  await user.press(button('Create folder'));
  expect(button('Taxes, 0 files')).toBeOnTheScreen();
  expect(currentTab().queryByLabelText('Folder name')).toBeNull();
});

test('a new folder gets the color that was chosen', async () => {
  const user = userEvent.setup();
  await renderApp();
  await user.press(button('New folder'));
  await user.type(currentTab().getByLabelText('Folder name'), 'Taxes');
  await user.press(currentTab().getByRole('radio', { name: 'lilac' }));
  expect(currentTab().getByRole('radio', { name: 'lilac' })).toBeChecked();
  await user.press(button('Create folder'));

  await user.longPress(button('Taxes, 0 files'));
  expect(currentTab().getByRole('radio', { name: 'lilac' })).toBeChecked();
});

test('renames a folder from its own screen', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/folder/invoices' });
  await user.press(button('Edit folder'));
  const name = currentTab().getByLabelText('Folder name');
  expect(name).toHaveDisplayValue('Invoices');
  await user.clear(name);
  await user.type(name, 'Bills');
  await user.press(button('Save'));
  expect(currentTab().getByRole('header', { name: 'Bills' })).toBeOnTheScreen();
});

test('closing the editor keeps the folder as it was', async () => {
  const user = userEvent.setup();
  await renderApp();
  await user.longPress(button('Invoices, 0 files'));
  await user.type(currentTab().getByLabelText('Folder name'), ' and bills');
  await user.press(button('Close'));
  expect(currentTab().queryByLabelText('Folder name')).toBeNull();
  expect(button('Invoices, 0 files')).toBeOnTheScreen();
});

test('deletes an empty folder without asking', async () => {
  const user = userEvent.setup();
  await renderApp();
  await user.longPress(button('Receipts, 0 files'));
  await andWait(user.press(button('Delete folder')));
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(currentTab().queryByRole('button', { name: /^Receipts/ })).toBeNull();
  expect(button('Invoices, 0 files')).toBeOnTheScreen();
});

test('asks before deleting a folder with papers, and can keep them elsewhere', async () => {
  const user = userEvent.setup();
  await renderApp({ documents: [bill] });
  await user.longPress(button('Invoices, 1 file'));
  await user.press(button('Delete folder'));
  expect(Alert.alert).toHaveBeenCalledWith('Delete “Invoices”?', 'It has 1 file inside.', expect.anything());
  expect(button('Invoices, 1 file')).toBeOnTheScreen();

  await pressAlert('Move files, then delete');
  expect(currentTab().getByRole('header', { name: 'Move the files to' })).toBeOnTheScreen();
  expect(currentTab().queryByRole('button', { name: /^Invoices 1 file/ })).toBeNull();
  await andWait(user.press(button(/^Receipts 0 files/)));
  expect(currentTab().queryByRole('button', { name: /^Invoices/ })).toBeNull();
  expect(button('Receipts, 1 file')).toBeOnTheScreen();
});

test('deletes a folder together with its papers', async () => {
  const user = userEvent.setup();
  await renderApp({ documents: [bill, doc('Policy', { folderId: 'insurance' })] });
  await user.longPress(button('Invoices, 1 file'));
  await user.press(button('Delete folder'));
  await andWait(pressAlert('Delete folder and 1 file'));
  expect(currentTab().queryByRole('button', { name: /^Invoices/ })).toBeNull();
  expect(currentTab().getByText('1 file in 3 folders')).toBeOnTheScreen();
});

test('undo brings a deleted folder back with its papers, from any tab', async () => {
  const user = userEvent.setup();
  await renderApp({ documents: [bill] });
  await user.longPress(button('Invoices, 1 file'));
  await user.press(button('Delete folder'));
  await andWait(pressAlert('Delete folder and 1 file'));
  expect(screen.getByText('Folder and 1 file deleted')).toBeOnTheScreen();

  await act(() => router.navigate('/recent'));
  expect(currentTab().queryByText('Bill')).toBeNull();
  await user.press(screen.getByRole('button', { name: 'Undo' }));
  expect(currentTab().getByText('Bill')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();

  await act(() => router.navigate('/'));
  expect(button('Invoices, 1 file')).toBeOnTheScreen();
});

test('a deletion can be undone for a few seconds, and not over a document', async () => {
  const user = userEvent.setup();
  await renderApp({ documents: [bill] });
  await user.longPress(button('Receipts, 0 files'));
  await andWait(user.press(button('Delete folder')));
  await act(() => router.navigate(`/document/${bill.id}`));
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  await act(() => router.back());
  expect(screen.getByRole('button', { name: 'Undo' })).toBeOnTheScreen();

  await act(() => jest.advanceTimersByTimeAsync(6000));
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  expect(currentTab().queryByRole('button', { name: /^Receipts/ })).toBeNull();
});

test('deleting the folder that is open goes back to Home at once', async () => {
  const user = userEvent.setup();
  await renderApp();
  await user.press(button('Receipts, 0 files'));
  await user.press(button('Edit folder'));
  await user.press(button('Delete folder'));
  // Sooner than a folder is left that another phone deleted.
  await act(() => jest.advanceTimersByTimeAsync(50));
  expect(screen).toHavePathname('/');
  expect(currentTab().queryByRole('button', { name: /^Receipts/ })).toBeNull();
});

test('without any folder left, Home offers to make one', async () => {
  const user = userEvent.setup();
  await renderApp();
  for (const name of ['Invoices', 'Insurance', 'Receipts', 'Warranties']) {
    await user.longPress(button(`${name}, 0 files`));
    await andWait(user.press(button('Delete folder')));
  }
  expect(currentTab().getByText('No folders')).toBeOnTheScreen();
  await user.press(currentTab().getAllByRole('button', { name: 'New folder' })[1]);
  expect(await findButton('Create folder')).toBeDisabled();
});

test('a card shows its newest paper', async () => {
  await renderApp({
    documents: [
      doc('Old', { folderId: 'invoices', addedAt: 1 }),
      doc('New', { folderId: 'invoices', addedAt: 2 }),
    ],
  });
  expect(currentTab().getByText('Newest: New')).toBeOnTheScreen();
  expect(currentTab().getAllByText('Nothing here yet')).toHaveLength(3);
});
