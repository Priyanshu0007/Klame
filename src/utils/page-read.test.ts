import { onPageRead, pageRead } from './page-read';

test('only the document that was read hears which page is open', () => {
  const [bill, letter] = [jest.fn(), jest.fn()];
  const stops = [onPageRead('bill', bill), onPageRead('letter', letter)];
  pageRead('bill', 2);
  expect(bill).toHaveBeenCalledWith(2);
  expect(letter).not.toHaveBeenCalled();
  stops.forEach((stop) => stop());
});

test('a document that is closed hears nothing', () => {
  const bill = jest.fn();
  onPageRead('bill', bill)();
  pageRead('bill', 2);
  expect(bill).not.toHaveBeenCalled();
});

test('closing the first of two screens with the same document leaves the second one listening', () => {
  const [first, second] = [jest.fn(), jest.fn()];
  const stopFirst = onPageRead('bill', first);
  const stopSecond = onPageRead('bill', second);
  stopFirst();
  pageRead('bill', 1);
  expect(second).toHaveBeenCalledWith(1);
  stopSecond();
});
