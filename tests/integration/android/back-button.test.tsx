import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Alert, BackHandler } from 'react-native';

import { doc } from '@/store/test-fixtures';

import { camera } from '../../support/camera';
import { currentTab, pressAlert, renderApp } from '../../support/render-app';

type Listener = Parameters<typeof BackHandler.addEventListener>[1];
type BackEvent = Parameters<Listener>[0];

/** The last screen that listens is asked first, and stops the rest by saying that it went back. */
const listeners: Listener[] = [];
const pressBack = () => act(async () => void [...listeners].reverse().some((listener) => listener({} as BackEvent)));

// Icons are letters of a font here, so they are a part of some names.
const button = (name: string | RegExp) => currentTab().getByRole('button', { name });

beforeEach(() => {
  camera.reset();
  listeners.length = 0;
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
    listeners.push(listener);
    return { remove: () => void listeners.splice(listeners.indexOf(listener), 1) };
  });
});

test('Back closes the whole-screen view, and leaves the paper open', async () => {
  const user = userEvent.setup();
  await renderApp({
    url: '/folder/invoices',
    documents: [doc('bill', { name: 'Water bill', folderId: 'invoices' })],
  });
  await user.press(button(/^Water bill/));
  await user.press(button('Read full screen'));
  expect(screen).toHavePathname('/document/read/bill');
  await pressBack();
  await waitFor(() => expect(screen).toHavePathname('/document/bill'));
});

test('Back in the camera asks before throwing pages away', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/folder/invoices' });
  await user.press(currentTab().getAllByRole('button', { name: 'Add files' })[0]);
  await user.press(button(/Scan with camera$/));
  await user.press(button('Scan the page'));
  await currentTab().findByRole('button', { name: 'Done. Review 1 page' });
  await pressBack();
  expect(Alert.alert).toHaveBeenCalledWith('Discard this page?', expect.any(String), expect.anything());
  await pressAlert('Discard');
  expect(screen).toHavePathname('/folder/invoices');
});

test('Back from the review goes to the camera with the pages, not past it', async () => {
  const user = userEvent.setup();
  await renderApp({ url: '/folder/invoices' });
  await user.press(currentTab().getAllByRole('button', { name: 'Add files' })[0]);
  await user.press(button(/Scan with camera$/));
  await user.press(button('Scan the page'));
  await user.press(await currentTab().findByRole('button', { name: 'Done. Review 1 page' }));
  await pressBack();
  expect(screen).toHavePathname('/scan');
  expect(button('Done. Review 1 page')).toBeOnTheScreen();
});
