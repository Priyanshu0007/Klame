import { act, fireEvent, screen, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { AppState } from 'react-native';
import TextReader, { type TextLine } from 'text-reader';

import { paper, purchaseText } from '@/details/test-paper';
import { disk } from '@/files/test-file-system';
import { store } from '@/store';
import { doc } from '@/store/test-fixtures';
import { documentRemoved, documentsAdded } from '@/store/vault-slice';

import { currentTab, renderApp } from '../support/render-app';

const button = (name: string | RegExp) => currentTab().getByRole('button', { name });
const findButton = (name: string | RegExp) => currentTab().findByRole('button', { name });
const queryButton = (name: string | RegExp) => currentTab().queryByRole('button', { name });

const readLines = jest.mocked(TextReader.readLines);
/** A new paper for each test, as the text of the last one is remembered. */
let made = 0;

// Always the last day of 2026, so that what is covered now still is when these tests run later.
const ahead = new Date(2026, 11, 31, 12).getTime() - Date.now();
const realNow = Date.now.bind(Date);
beforeEach(() => {
  jest.spyOn(Date, 'now').mockImplementation(() => realNow() + ahead);
  readLines.mockReset().mockResolvedValue(paper(purchaseText));
});

/** Opens a paper from before there were details. */
async function openScan(parameters = '') {
  const user = userEvent.setup();
  const scan = doc(`scan-${++made}`, { name: 'Scan 24 Dec 2026', folderId: 'invoices' });
  await renderApp({ url: `/document/${scan.id}${parameters}`, documents: [scan] });
  return user;
}

/** Opens the sheet of the purchase, after it was read. */
async function openDetails() {
  const user = await openScan();
  await user.press(button('Read details'));
  await user.press(await findButton('Covered until 12 Mar 2028, 1 to check'));
  return user;
}

test('a paper from before is read when asked, and then says what matters', async () => {
  const user = await openScan();
  await user.press(button('Read details'));
  await user.press(await findButton('Covered until 12 Mar 2028, 1 to check'));
  expect(currentTab().getByRole('header', { name: 'Product purchase' })).toBeOnTheScreen();
  expect(button('Shop, Croma, Check this')).toBeOnTheScreen();
  expect(button('Bought, 12 Mar 2026')).toBeOnTheScreen();
  expect(button('Total, ₹54,990')).toBeOnTheScreen();
  expect(button('Warranty, 2 years')).toBeOnTheScreen();
  expect(button('Covered until, 12 Mar 2028, From the warranty')).toBeOnTheScreen();
});

test('a government document shows its own lines, and until when it is valid', async () => {
  readLines.mockResolvedValue(
    paper('GOVERNMENT OF DELHI\nDated: 10-04-2026\nFIRE SAFETY CERTIFICATE\nValid with effect from 10-04-2026 for a period of Three Years')
  );
  const user = await openScan();
  await user.press(button('Read details'));
  await user.press(await findButton('Valid until 10 Apr 2029'));
  expect(currentTab().getByRole('header', { name: 'Government document' })).toBeOnTheScreen();
  expect(button('Document, Fire Safety Certificate')).toBeOnTheScreen();
  expect(button('Issued by, Government of Delhi')).toBeOnTheScreen();
  expect(button('Valid until, 10 Apr 2029, From how long it is valid')).toBeOnTheScreen();
  expect(queryButton(/^Shop|^Total|^Warranty/)).toBeNull();
});

test('a paper that was taken for something else can be made a book', async () => {
  const user = await openDetails();
  await user.press(button('Change type. Product purchase'));
  await user.press(button('Book'));
  await user.press(await findButton(/^Author/));
  await user.type(currentTab().getByLabelText('Author'), 'Charles Darwin');
  await user.press(button('Save'));
  expect(button('Author, Charles Darwin')).toBeOnTheScreen();
  expect(queryButton(/^Shop|^Total|^Warranty/)).toBeNull();
});

test('says that it is reading while it is', async () => {
  let finish = (_: TextLine[]) => {};
  readLines.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  const user = await openScan();
  await user.press(button('Read details'));
  expect(button('Reading details…')).toBeDisabled();
  finish(paper(purchaseText));
  expect(await findButton(/^Covered until/)).toBeOnTheScreen();
});

test('correcting the day it was bought moves the end of the warranty', async () => {
  const user = await openDetails();
  await user.press(button('Bought, 12 Mar 2026'));
  await fireEvent.changeText(currentTab().getByLabelText('Day'), '2026-03-13');
  await user.press(button('Save'));
  expect(button('Bought, 13 Mar 2026')).toBeOnTheScreen();
  expect(button('Covered until, 13 Mar 2028, From the warranty')).toBeOnTheScreen();
});

test('an uncertain line can be confirmed or corrected', async () => {
  const user = await openDetails();
  await user.press(button('Shop, Croma, Check this'));
  await user.press(button('It is right'));
  expect(button('Shop, Croma')).toBeOnTheScreen();
  expect(button('Covered until 12 Mar 2028')).toBeOnTheScreen();

  await user.press(button('Shop, Croma'));
  expect(queryButton('It is right')).toBeNull();
  const shop = currentTab().getByLabelText('Shop');
  await user.clear(shop);
  expect(button('Save')).toBeDisabled();
  await user.type(shop, 'Vijay Sales');
  await user.press(button('Save'));
  expect(button('Shop, Vijay Sales')).toBeOnTheScreen();
});

test('without a warranty there is no end, and the total counts', async () => {
  const user = await openDetails();
  await user.press(button('Warranty, 2 years'));
  await user.press(button('Clear'));
  expect(button('Warranty, Add')).toBeOnTheScreen();
  expect(button('Covered until, Add')).toBeOnTheScreen();
  expect(button('₹54,990 on 12 Mar 2026, 1 to check')).toBeOnTheScreen();
});

test('a warranty can be entered in months', async () => {
  const user = await openDetails();
  await user.press(button('Warranty, 2 years'));
  const count = currentTab().getByLabelText('Warranty');
  await user.clear(count);
  await user.type(count, '0');
  expect(button('Save')).toBeDisabled();
  await user.clear(count);
  await user.type(count, '18');
  await user.press(currentTab().getByRole('radio', { name: 'Months' }));
  await user.press(button('Save'));
  expect(button('Warranty, 18 months')).toBeOnTheScreen();
  expect(button('Covered until, 12 Sep 2027, From the warranty')).toBeOnTheScreen();
});

test('leaving a line without saving changes nothing', async () => {
  const user = await openDetails();
  await user.press(button('Total, ₹54,990'));
  await user.type(currentTab().getByLabelText('Total'), '9');
  await user.press(button('Back to details'));
  expect(button('Total, ₹54,990')).toBeOnTheScreen();
});

test('another type shows its own lines, and keeps what was confirmed', async () => {
  const user = await openDetails();
  await user.press(button('Shop, Croma, Check this'));
  await user.press(button('It is right'));
  await user.press(button('Change type. Product purchase'));
  await user.press(button('Bill'));
  expect(currentTab().getByRole('header', { name: 'Bill' })).toBeOnTheScreen();
  expect(await findButton('Amount, ₹54,990')).toBeOnTheScreen();
  expect(button('Company, Croma')).toBeOnTheScreen();
  expect(button('Due, Add')).toBeOnTheScreen();
});

test('a paper that cannot be read can still be filled in', async () => {
  readLines.mockRejectedValue(new Error('damaged'));
  const user = await openScan();
  await user.press(button('Read details'));
  await user.press(await findButton('Could not read this paper'));
  await user.press(button('Total, Add'));
  await user.type(currentTab().getByLabelText('Total'), '₹500');
  await user.press(button('Save'));
  expect(button('Total, ₹500')).toBeOnTheScreen();
  await user.press(button('Close'));
  expect(button('₹500')).toBeOnTheScreen();
});

test('a paper that says nothing offers to add details', async () => {
  readLines.mockResolvedValue([]);
  const user = await openScan();
  await user.press(button('Read details'));
  await user.press(await findButton('Add details'));
  expect(currentTab().getByRole('header', { name: 'Other paper' })).toBeOnTheScreen();
  expect(button('Date, Add')).toBeOnTheScreen();
});

test('a link can open a paper with its details', async () => {
  await openScan('?details=1');
  expect(await currentTab().findByRole('header', { name: 'Other paper' })).toBeOnTheScreen();
});

test('the days that are left are right again when the app comes back a day later', async () => {
  const end = { value: '2027-01-10', sure: true };
  const scan = doc(`scan-${++made}`, { folderId: 'invoices', details: { kind: 'insurance', lines: { end } } });
  jest.mocked(AppState.addEventListener).mockClear();
  await renderApp({ url: '/folder/invoices', documents: [scan] });
  expect(currentTab().getByText('Cover ends in 10 days')).toBeOnTheScreen();
  jest.spyOn(Date, 'now').mockImplementation(() => realNow() + ahead + 24 * 60 * 60 * 1000);
  await act(async () => {
    for (const [event, listener] of jest.mocked(AppState.addEventListener).mock.calls) {
      if (event === 'change') listener('active');
    }
  });
  expect(currentTab().getByText('Cover ends in 9 days')).toBeOnTheScreen();
});

describe('after papers are added', () => {
  /** Saves new papers, as a scan or the file picker does. Gives back their ids. */
  async function add(...names: string[]) {
    const papers = names.map((name) => doc(`new-${++made}`, { name, folderId: 'invoices' }));
    for (const { file } of papers) disk.files.set(`app/Documents/${file}`, 100);
    await act(async () => void store.dispatch(documentsAdded(papers)));
    return papers.map(({ id }) => id);
  }
  const card = (name: string | RegExp) => screen.queryByRole('button', { name });

  test('a card says what was read, and opens it', async () => {
    let finish = (_: TextLine[]) => {};
    readLines.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const user = userEvent.setup();
    await renderApp();
    const [id] = await add('Scan 31 Dec 2026');
    expect(card('Reading Scan 31 Dec 2026')).toBeDisabled();
    await act(async () => finish(paper(purchaseText)));
    await user.press(card('Croma, Covered until 12 Mar 2028, 1 to check')!);
    expect(screen).toHavePathname(`/document/${id}`);
    expect(await currentTab().findByRole('header', { name: 'Product purchase' })).toBeOnTheScreen();
    await act(() => router.back());
    expect(card(/^Croma/)).toBeNull();
  });

  test('the card of several papers opens Recent', async () => {
    const user = userEvent.setup();
    await renderApp();
    await add('One', 'Two');
    await user.press(await screen.findByRole('button', { name: '2 papers read, 2 to check' }));
    expect(screen).toHavePathname('/recent');
  });

  test('the card goes by itself, but not while it cannot be seen', async () => {
    await renderApp();
    const [id] = await add('Scan');
    expect(card(/^Croma/)).toBeOnTheScreen();
    await act(() => router.navigate(`/document/${id}`));
    expect(card(/^Croma/)).toBeNull();
    await act(() => jest.advanceTimersByTimeAsync(9000));
    await act(() => router.back());
    expect(card(/^Croma/)).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTimeAsync(7900));
    expect(card(/^Croma/)).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTimeAsync(200));
    expect(card(/^Croma/)).toBeNull();
  });

  test('the card goes with its paper', async () => {
    await renderApp();
    const [id] = await add('Scan');
    await act(async () => void store.dispatch(documentRemoved(id)));
    expect(card(/^Croma/)).toBeNull();
  });

  test('a paper that says nothing has no card, and looks as before in its folder', async () => {
    readLines.mockResolvedValue([]);
    await renderApp({ url: '/folder/invoices' });
    await add('Scan');
    expect(card(/^(Reading|Scan$)/)).toBeNull();
    expect(currentTab().getByText('Scan')).toBeOnTheScreen();
    expect(currentTab().queryByText(/^Cover/)).toBeNull();
  });

  test('what matters stands in the folder', async () => {
    await renderApp({ url: '/folder/invoices' });
    await add('Scan');
    expect(currentTab().getByText('Covered until 12 Mar 2028')).toBeOnTheScreen();
  });

  test('a warranty that has to be checked says so in the folder', async () => {
    readLines.mockResolvedValue(paper(purchaseText.replace(/^.*[Ww]arranty.*$/m, '2 years warranty on battery')));
    await renderApp({ url: '/folder/invoices' });
    await add('Scan');
    expect(currentTab().getByText('Covered until 12 Mar 2028, check this')).toBeOnTheScreen();
  });
});
