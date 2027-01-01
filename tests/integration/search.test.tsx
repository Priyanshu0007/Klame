import { fireEvent, screen, userEvent } from '@testing-library/react-native';

import { doc } from '@/store/test-fixtures';

import { currentTab, renderApp } from '../support/render-app';

const documents = [
  doc('1', { name: 'Water bill', folderId: 'invoices' }),
  doc('2', { name: 'Résumé', folderId: 'receipts' }),
];

/** Types into the search bar that iOS draws. */
async function search(text: string) {
  const [bar] = screen.container.queryAll((element) => element.type === 'RNSSearchBar');
  await fireEvent(bar, 'changeText', { nativeEvent: { text } });
}

beforeEach(() => renderApp({ url: '/search', documents }));

test('says what can be searched before anything is typed', () => {
  expect(currentTab().getByText('Find any file')).toBeOnTheScreen();
  expect(currentTab().getByText('Search by its name, its folder or its shop.')).toBeOnTheScreen();
});

test.each([
  ['a part of the name', 'ter'],
  ['the name in capitals', 'WATER'],
  ['its folder', 'invoic'],
  ['words of both, with spaces around them', '  bill invoices '],
])('finds a paper by %s', async (_, text) => {
  await search(text);
  expect(currentTab().getByRole('button', { name: /^Water bill/ })).toBeOnTheScreen();
  expect(currentTab().getByText('1 file')).toBeOnTheScreen();
  expect(currentTab().queryByText('Résumé')).toBeNull();
});

test('finds a name with accents without typing them', async () => {
  await search('resume');
  expect(currentTab().getByText('Résumé')).toBeOnTheScreen();
});

test('says so when nothing matches', async () => {
  await search('passport');
  expect(currentTab().getByText('Nothing matches “passport”')).toBeOnTheScreen();
});

test('opens a paper that was found, and comes back to the results', async () => {
  const user = userEvent.setup();
  await search('water');
  await user.press(currentTab().getByRole('button', { name: /^Water bill/ }));
  expect(currentTab().getByRole('header', { name: 'Water bill' })).toBeOnTheScreen();
  await user.press(currentTab().getByRole('button', { name: 'Back' }));
  expect(currentTab().getByRole('button', { name: /^Water bill/ })).toBeOnTheScreen();
});
