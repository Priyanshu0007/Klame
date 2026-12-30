import { userEvent } from '@testing-library/react-native';
import { getDocumentAsync, type DocumentPickerAsset } from 'expo-document-picker';
import { Alert } from 'react-native';

import { disk } from '@/files/test-file-system';
import { doc } from '@/store/test-fixtures';

import { currentTab, renderApp } from '../support/render-app';

const button = (name: string | RegExp) => currentTab().getByRole('button', { name });
const pick = jest.mocked(getDocumentAsync);

/** What the system's picker gives back. It has made a copy of each file, except of a `lost` one. */
function willPick(names: string[], lost?: string) {
  const assets = names.map((name): DocumentPickerAsset => {
    const path = `app/Caches/DocumentPicker/${name}`;
    if (name !== lost) disk.files.set(path, 1000);
    return { uri: `file:///${path}`, name, mimeType: 'application/pdf', lastModified: 0 };
  });
  pick.mockResolvedValue({ canceled: false, assets });
}

test('files a paper from the phone into the folder that was chosen', async () => {
  const user = userEvent.setup();
  await renderApp();
  willPick(['Water bill.pdf']);
  await user.press(button('Add files'));
  await user.press(button('Choose files'));
  expect(await currentTab().findByText('Where does this go?')).toBeOnTheScreen();
  await user.press(button(/^Receipts 0 files/));
  await user.press(button('Add 1 file to Receipts'));
  expect(button('Receipts, 1 file')).toBeOnTheScreen();
  expect(currentTab().getByText('Newest: Water bill')).toBeOnTheScreen();
});

test('suggests the folder that was used last', async () => {
  const user = userEvent.setup();
  await renderApp({ documents: [doc('Policy', { folderId: 'insurance' })] });
  willPick(['a.pdf', 'b.pdf']);
  await user.press(button('Add files'));
  await user.press(button('Choose files'));
  expect(await currentTab().findByText('Where do these 2 go?')).toBeOnTheScreen();
  await user.press(button('Add 2 files to Insurance'));
  expect(button('Insurance, 3 files')).toBeOnTheScreen();
});

test('files into a folder that is made on the way', async () => {
  const user = userEvent.setup();
  await renderApp();
  willPick(['Return.pdf']);
  await user.press(button('Add files'));
  await user.press(button('Choose files'));
  await currentTab().findByText('Where does this go?');
  // The first one is the button on Home, behind the sheet.
  await user.press(currentTab().getAllByRole('button', { name: 'New folder' })[1]);
  await user.type(currentTab().getByLabelText('Folder name'), 'Taxes');
  await user.press(button('Create folder'));
  await user.press(button('Add 1 file to Taxes'));
  expect(button('Taxes, 1 file')).toBeOnTheScreen();
});

test('in an open folder, there is no question where it goes', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/folder/invoices' });
  willPick(['Water bill.pdf']);
  await user.press(currentTab().getAllByRole('button', { name: 'Add files' })[0]);
  expect(currentTab().getByText('Add to Invoices')).toBeOnTheScreen();
  await user.press(button('Choose files'));
  expect(await currentTab().findByRole('button', { name: /^Water bill/ })).toBeOnTheScreen();
  expect(currentTab().queryByText('Where does this go?')).toBeNull();
});

test('a second paper with the same name gets a number', async () => {
  const user = userEvent.setup();
  await renderApp({
    url: '/folder/invoices',
    documents: [doc('1', { name: 'Water bill', folderId: 'invoices' })],
  });
  willPick(['Water bill.pdf']);
  await user.press(button('Add files'));
  await user.press(button('Choose files'));
  expect(await currentTab().findByRole('button', { name: /^Water bill 2/ })).toBeOnTheScreen();
});

test('keeps the good files when one cannot be copied, and names that one', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/folder/invoices' });
  willPick(['Good.pdf', 'Bad.pdf', 'Fine.pdf'], 'Bad.pdf');
  await user.press(currentTab().getAllByRole('button', { name: 'Add files' })[0]);
  await user.press(button('Choose files'));
  expect(await currentTab().findByText('One file was not added')).toBeOnTheScreen();
  expect(currentTab().getByText('Bad.pdf')).toBeOnTheScreen();
  await user.press(button('Done'));
  expect(currentTab().queryByText('Bad.pdf')).toBeNull();
  expect(button(/^Good/)).toBeOnTheScreen();
  expect(button(/^Fine/)).toBeOnTheScreen();
  expect(currentTab().getByText('2 files')).toBeOnTheScreen();
});

test('nothing changes when no file is chosen', async () => {
  const user = userEvent.setup();
  await renderApp();
  pick.mockResolvedValue({ canceled: true, assets: null });
  await user.press(button('Add files'));
  await user.press(button('Choose files'));
  expect(currentTab().queryByText('Where does this go?')).toBeNull();
  expect(currentTab().getByText('No files yet')).toBeOnTheScreen();
  expect(Alert.alert).not.toHaveBeenCalled();
});

test('says so when the picker cannot open', async () => {
  const user = userEvent.setup();
  await renderApp();
  pick.mockRejectedValue(new Error('No space'));
  await user.press(button('Add files'));
  await user.press(button('Choose files'));
  expect(Alert.alert).toHaveBeenCalledWith('Could not open the files', expect.any(String));
});

test('a second tap while the picker opens is no reason to complain', async () => {
  const user = userEvent.setup();
  await renderApp();
  pick.mockRejectedValue(Object.assign(new Error('x'), { code: 'ERR_PICKING_IN_PROGRESS' }));
  await user.press(button('Add files'));
  await user.press(button('Choose files'));
  expect(Alert.alert).not.toHaveBeenCalled();
});

test('the copies the system made are gone afterwards', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/folder/invoices' });
  willPick(['Good.pdf']);
  // iOS keeps one of its own as well.
  disk.files.set('app/tmp/com.example.app-Inbox/Good.pdf', 1000);
  await user.press(currentTab().getAllByRole('button', { name: 'Add files' })[0]);
  await user.press(button('Choose files'));
  await currentTab().findByRole('button', { name: /^Good/ });
  expect([...disk.files.keys()]).toEqual([expect.stringMatching(/^app\/Documents\/files\//)]);
});
