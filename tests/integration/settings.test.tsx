import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import CloudAccess from 'cloud-access';
import { router } from 'expo-router';
import { Alert, Appearance } from 'react-native';

import { disk } from '@/files/test-file-system';
import { doc } from '@/store/test-fixtures';

import { inCloud } from '../support/cloud-storage';
import { currentTab, pressAlert, renderApp } from '../support/render-app';

const button = (name: string | RegExp) => currentTab().getByRole('button', { name });
const radio = (name: string) => currentTab().getByRole('radio', { name });
const papers = [
  doc('Rent', { folderId: 'invoices', addedAt: 2, size: 3_000_000 }),
  doc('Gas', { folderId: 'receipts', addedAt: 1, size: 1_000_000 }),
];
const goTo = (url: '/' | '/settings' | '/folder/invoices') => act(async () => router.navigate(url));

test('chooses how the app looks', async () => {
  const user = userEvent.setup();
  const setScheme = jest.spyOn(Appearance, 'setColorScheme');
  await renderApp({ url: '/settings' });
  expect(radio('System')).toBeChecked();
  await user.press(radio('Dark'));
  expect(radio('Dark')).toBeChecked();
  expect(radio('System')).not.toBeChecked();
  expect(setScheme).toHaveBeenLastCalledWith('dark');
});

test('shows how much room the papers take', async () => {
  await renderApp({ url: '/settings', documents: papers });
  expect(currentTab().getByText('4.0 MB')).toBeOnTheScreen();
  expect(currentTab().getByText('3.0 MB')).toBeOnTheScreen();
  expect(currentTab().getByText('Stored only on this phone')).toBeOnTheScreen();
});

test('the default sort applies to folders without one of their own', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/settings', documents: [...papers, doc('Bank', { folderId: 'invoices' })] });
  await user.press(button('Default sort Newest first'));
  await user.press(button('Name, A to Z'));
  expect(button('Default sort Name, A to Z')).toBeOnTheScreen();
  await goTo('/folder/invoices');
  expect(button('Sorted by Name, A to Z. Change')).toBeOnTheScreen();
});

test('deletes everything, but only when told twice', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/settings', documents: papers });
  await user.press(button('Delete everything'));
  expect(Alert.alert).toHaveBeenCalledWith(
    'Delete everything?',
    '2 files and your folders will be deleted from this phone. This cannot be undone.',
    expect.anything()
  );
  await pressAlert('Cancel');
  expect(currentTab().getByText('4.0 MB')).toBeOnTheScreen();

  await user.press(button('Delete everything'));
  await pressAlert('Delete everything');
  expect(currentTab().getByText('0 KB')).toBeOnTheScreen();
  expect([...disk.files.keys()]).toEqual([]);
  await goTo('/');
  expect(currentTab().getByText('No files yet')).toBeOnTheScreen();
  expect(button('Invoices, 0 files')).toBeOnTheScreen();
});

describe('sync', () => {
  const getAccount = jest.mocked(CloudAccess.getICloudAccount);
  const theSwitch = () => currentTab().getByRole('switch', { name: 'Sync with iCloud' });
  const flip = (on: boolean) => fireEvent(theSwitch(), 'valueChange', on);

  beforeEach(() => {
    inCloud.clear();
    getAccount.mockResolvedValue('mine');
    jest.mocked(CloudAccess.isICloudAccount).mockResolvedValue(true);
    jest.mocked(CloudAccess.getICloudUploads).mockResolvedValue({ waiting: 0, full: false });
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  test('turning it on puts the papers in the cloud and says when that is done', async () => {
    await renderApp({ url: '/settings', documents: papers });
    expect(theSwitch()).not.toBeChecked();
    await flip(true);
    expect(await currentTab().findByText('Up to date')).toBeOnTheScreen();
    expect(theSwitch()).toBeChecked();
    expect([...inCloud.keys()].filter((name) => name.startsWith('paper.'))).toHaveLength(2);
    expect(currentTab().getByText('On this phone and in iCloud')).toBeOnTheScreen();
  });

  test('without an iCloud account it stays off and says what to do', async () => {
    getAccount.mockResolvedValue(null);
    await renderApp({ url: '/settings' });
    await flip(true);
    expect(await currentTab().findByText(/^Sign in to iCloud in the Settings app first/)).toBeOnTheScreen();
    expect(theSwitch()).not.toBeChecked();
  });

  test('by hand, a change waits until the person asks for it', async () => {
    const user = userEvent.setup();
    await renderApp({ url: '/settings', documents: papers });
    await flip(true);
    await currentTab().findByText('Up to date');
    await user.press(radio('Manual'));
    expect(currentTab().getByText(/^Last synced today at/)).toBeOnTheScreen();
    expect(currentTab().getByText('On this phone and in iCloud once synced')).toBeOnTheScreen();

    const before = inCloud.size;
    await goTo('/');
    await user.press(button('New folder'));
    await user.type(currentTab().getByLabelText('Folder name'), 'Taxes');
    await user.press(button('Create folder'));
    await act(() => jest.advanceTimersByTimeAsync(60_000));
    expect(inCloud.size).toBe(before);

    await goTo('/settings');
    await user.press(button('Sync now'));
    await waitFor(() => expect(inCloud.size).toBe(before + 1));
  });

  test('turning it off keeps the papers here', async () => {
    await renderApp({ url: '/settings', documents: papers });
    await flip(true);
    await currentTab().findByText('Up to date');
    await flip(false);
    expect(theSwitch()).not.toBeChecked();
    expect(currentTab().getByText('4.0 MB')).toBeOnTheScreen();
  });

  test('deleting everything then asks where', async () => {
    const user = userEvent.setup();
    await renderApp({ url: '/settings', documents: papers });
    await flip(true);
    await currentTab().findByText('Up to date');
    await user.press(button('Delete everything'));
    await pressAlert('Only here');
    expect(theSwitch()).not.toBeChecked();
    expect(currentTab().getByText('0 KB')).toBeOnTheScreen();
    expect([...inCloud.keys()].filter((name) => name.startsWith('paper.'))).toHaveLength(2);
  });

  test('deleting everything everywhere empties the cloud too', async () => {
    const user = userEvent.setup();
    await renderApp({ url: '/settings', documents: papers });
    await flip(true);
    await currentTab().findByText('Up to date');
    await user.press(button('Delete everything'));
    await pressAlert('Everywhere');
    await user.press(await currentTab().findByRole('button', { name: 'Sync now' }));
    await waitFor(() =>
      expect([...inCloud.keys()].filter((name) => name.startsWith('paper.'))).toEqual([])
    );
    expect(screen).toHavePathname('/settings');
  });
});
