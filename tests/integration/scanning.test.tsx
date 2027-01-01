import { fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import { getDocumentAsync } from 'expo-document-picker';
import { Alert } from 'react-native';
import TextReader from 'text-reader';

import { disk } from '@/files/test-file-system';

import { camera } from '../support/camera';
import { currentTab, pressAlert, renderApp } from '../support/render-app';

const button = (name: string | RegExp) => currentTab().getByRole('button', { name });
const findButton = (name: string | RegExp) => currentTab().findByRole('button', { name });
const stored = () => [...disk.files.keys()].filter((path) => path.startsWith('app/Documents/files/'));

/** Opens the camera from the folder Invoices, or from Home. */
async function openCamera(from: 'Home' | 'Invoices') {
  const user = userEvent.setup();
  await renderApp({ url: from === 'Home' ? '/' : '/folder/invoices' });
  await user.press(currentTab().getAllByRole('button', { name: 'Add files' })[0]);
  await user.press(button('Scan with camera'));
  expect(screen).toHavePathname('/scan');
  return user;
}

beforeEach(() => camera.reset());

test('scans two pages into one paper in the folder that was open', async () => {
  const user = await openCamera('Invoices');
  await user.press(button('Scan the page'));
  await findButton('Done. Review 1 page');
  await user.press(button('Scan the page'));
  await user.press(await findButton('Done. Review 2 pages'));
  expect(screen).toHavePathname('/scan/review');

  await user.press(button(/^Name: Scan .* Change$/));
  const name = currentTab().getByLabelText('Name');
  await user.clear(name);
  await user.type(name, 'Lease');
  await user.press(button('Save'));
  await user.press(button('Save to Invoices'));
  expect(await findButton(/^Lease/)).toBeOnTheScreen();
  expect(screen).toHavePathname('/folder/invoices');
  expect(stored()).toEqual([expect.stringMatching(/\.pdf$/)]);

  // The next scan starts empty.
  await user.press(button('Add files'));
  await user.press(button('Scan with camera'));
  expect(currentTab().queryByRole('button', { name: /^Done/ })).toBeNull();
});

test('a paper is saved at once, however long it takes to read', async () => {
  jest.mocked(TextReader.readLines).mockReturnValueOnce(new Promise(() => {}));
  const user = await openCamera('Invoices');
  await user.press(button('Scan the page'));
  await user.press(await findButton('Done. Review 1 page'));
  await user.press(button('Save to Invoices'));
  expect(await findButton(/^Scan/)).toBeOnTheScreen();
  expect(screen).toHavePathname('/folder/invoices');
  await waitFor(() => expect(TextReader.readLines).toHaveBeenCalled());
});

test('from Home, asks for the folder after scanning', async () => {
  const user = await openCamera('Home');
  await user.press(button('Scan the page'));
  await user.press(await findButton('Done. Review 1 page'));
  await user.press(button('Save'));
  expect(currentTab().getByText('Where does this go?')).toBeOnTheScreen();
  await user.press(button(/^Warranties/));
  await user.press(button('Add 1 file to Warranties'));
  expect(await findButton('Warranties, 1 file')).toBeOnTheScreen();
});

test('a photo is kept as a picture', async () => {
  const user = await openCamera('Invoices');
  await user.press(currentTab().getByRole('radio', { name: 'Photo' }));
  await user.press(button('Take a photo'));
  await user.press(await findButton('Done. Review 1 page'));
  expect(currentTab().queryByRole('button', { name: 'Fix the edges' })).toBeNull();
  await user.press(button('Save to Invoices'));
  await findButton(/^Photo/);
  expect(stored()).toEqual([expect.stringMatching(/\.jpg$/)]);
});

test('without a page in the picture, asks for its edges', async () => {
  camera.findsPage = false;
  const user = await openCamera('Invoices');
  await user.press(button('Scan the page'));
  expect(await currentTab().findByText('No page found. Drag the corners to its edges.')).toBeOnTheScreen();
  camera.findsPage = true;
  await user.press(button('Find again'));
  expect(await currentTab().findByText('Page found. Drag a corner to correct it.')).toBeOnTheScreen();
  await user.press(button('Done'));
  expect(await findButton('Done. Review 1 page')).toBeOnTheScreen();
});

test('changes how a page looks', async () => {
  const user = await openCamera('Invoices');
  await user.press(button('Scan the page'));
  await user.press(await findButton('Done. Review 1 page'));
  await user.press(button('Change how it looks'));
  expect(currentTab().getByRole('radio', { name: 'Clean' })).toBeChecked();
  await user.press(currentTab().getByRole('radio', { name: 'Black and white' }));
  await waitFor(() => expect(currentTab().getByRole('radio', { name: 'Black and white' })).toBeChecked());
});

test('deleting the only page goes back to the camera', async () => {
  const user = await openCamera('Invoices');
  await user.press(button('Scan the page'));
  await user.press(await findButton('Done. Review 1 page'));
  await user.press(button('Delete'));
  await pressAlert('Cancel');
  expect(screen).toHavePathname('/scan/review');
  await user.press(button('Delete'));
  await pressAlert('Delete');
  expect(screen).toHavePathname('/scan');
  expect(currentTab().queryByRole('button', { name: /^Done/ })).toBeNull();
});

test('asks before throwing scanned pages away', async () => {
  const user = await openCamera('Invoices');
  await user.press(button('Scan the page'));
  await findButton('Done. Review 1 page');
  await user.press(button('Close the camera'));
  expect(Alert.alert).toHaveBeenCalledWith('Discard this page?', expect.any(String), expect.anything());
  await pressAlert('Keep scanning');
  expect(button('Done. Review 1 page')).toBeOnTheScreen();

  await user.press(button('Close the camera'));
  await pressAlert('Discard');
  expect(screen).toHavePathname('/folder/invoices');
  expect(currentTab().getByText('No files here yet')).toBeOnTheScreen();
  expect([...disk.files.keys()]).toEqual([]);
});

test('closes at once when nothing was scanned', async () => {
  const user = await openCamera('Invoices');
  await user.press(button('Close the camera'));
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(screen).toHavePathname('/folder/invoices');
});

test('a picture that cannot be taken is told, and the next one works', async () => {
  camera.broken = true;
  const user = await openCamera('Invoices');
  await user.press(button('Scan the page'));
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith('The picture could not be taken', 'Please try again.')
  );
  camera.broken = false;
  await user.press(button('Scan the page'));
  expect(await findButton('Done. Review 1 page')).toBeOnTheScreen();
});

test('without the camera allowed, files can still be added', async () => {
  camera.allowed = false;
  const user = await openCamera('Invoices');
  await user.press(button('Allow camera'));
  expect(camera.requestPermission).toHaveBeenCalled();
  disk.files.set('app/Caches/DocumentPicker/Bill.pdf', 1000);
  jest.mocked(getDocumentAsync).mockResolvedValue({
    canceled: false,
    assets: [
      { uri: 'file:///app/Caches/DocumentPicker/Bill.pdf', name: 'Bill.pdf', mimeType: 'application/pdf', lastModified: 0 },
    ],
  });
  await user.press(button('Choose files instead'));
  expect(await findButton(/^Bill/)).toBeOnTheScreen();
  expect(screen).toHavePathname('/folder/invoices');
});

/** Scans pages in the folder Invoices and opens them for review. */
async function review(pages: number) {
  const user = await openCamera('Invoices');
  for (let page = 1; page <= pages; page += 1) {
    await user.press(button('Scan the page'));
    await findButton(page === 1 ? 'Done. Review 1 page' : `Done. Review ${page} pages`);
  }
  await user.press(button(/^Done/));
  return user;
}

test('a scan that cannot be saved is still there to try again', async () => {
  const user = await review(1);
  const pictures = new Map(disk.files);
  disk.files.clear();
  await user.press(button('Save to Invoices'));
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith('1 page could not be saved', expect.stringMatching(/still here/))
  );
  expect(screen).toHavePathname('/scan/review');

  for (const [path, size] of pictures) disk.files.set(path, size);
  await user.press(button('Save to Invoices'));
  expect(await findButton(/^Scan/)).toBeOnTheScreen();
});

test('pages can change places without dragging them', async () => {
  await review(2);
  expect(button('Page 2 of 2')).toBeSelected();
  await fireEvent(button('Page 2 of 2'), 'accessibilityAction', { nativeEvent: { actionName: 'earlier' } });
  // The page that was in view stays in view, in its new place.
  expect(button('Page 1 of 2')).toBeSelected();
  expect(button('Page 2 of 2')).not.toBeSelected();
});

test('deletes one of two pages', async () => {
  const user = await review(2);
  await user.press(button('Delete'));
  await pressAlert('Delete');
  expect(screen).toHavePathname('/scan/review');
  expect(button('Page 1 of 1')).toBeSelected();
});

test('takes a page again without adding another', async () => {
  const user = await review(1);
  await user.press(button('Take it again'));
  expect(screen).toHavePathname('/scan');
  await user.press(button('Scan the page'));
  await waitFor(() => expect(screen).toHavePathname('/scan/review'));
  expect(camera.taken).toBe(2);
  expect(button('Page 1 of 1')).toBeOnTheScreen();
});

test('a page that cannot be turned is told, and stays as it was', async () => {
  const user = await review(1);
  disk.files.clear();
  await user.press(button('Turn a quarter to the right'));
  await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('The page could not be changed', expect.any(String)));
  expect(button('Page 1 of 1')).toBeOnTheScreen();
});
