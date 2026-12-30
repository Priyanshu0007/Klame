import { screen, userEvent } from '@testing-library/react-native';

import { doc } from '@/store/test-fixtures';

import { currentTab, renderApp } from '../support/render-app';

test('looks only at the tab that is showing', async () => {
  await renderApp({ url: '/search', documents: [doc('Bill', { folderId: 'invoices' })] });
  // On Recent, which is there but not showing.
  expect(screen.getByText('Bill')).toBeOnTheScreen();
  expect(currentTab().queryByText('Bill')).toBeNull();
});

test('opens a folder and goes back', async () => {
  const user = userEvent.setup();
  await renderApp();
  await user.press(currentTab().getByRole('button', { name: 'Invoices, 0 files' }));
  expect(screen).toHavePathname('/folder/invoices');
  expect(currentTab().getByText('No files here yet')).toBeOnTheScreen();
  await user.press(currentTab().getByRole('button', { name: 'Back' }));
  expect(screen).toHavePathname('/');
});
