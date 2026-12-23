import { connectSearchField, openSearch, searchOpenedFrom, searchShown } from './open-search';

const connect = () => {
  const field = { opened: jest.fn(), openKeyboard: jest.fn() };
  return { ...field, disconnect: connectSearchField(field) };
};

afterEach(() => searchShown(false));

test('opens the keyboard once the tab is on screen, not before', () => {
  const field = connect();
  openSearch('(recent)');
  expect(field.opened).toHaveBeenCalledWith('(recent)');
  expect(searchOpenedFrom()).toBe('(recent)');
  expect(field.openKeyboard).not.toHaveBeenCalled();
  searchShown(true);
  expect(field.openKeyboard).toHaveBeenCalledTimes(1);
  field.disconnect();
});

test('waits for the field the first time, when the tab can be shown before it', () => {
  openSearch('(home)');
  searchShown(true);
  const field = connect();
  expect(field.openKeyboard).toHaveBeenCalledTimes(1);
  field.disconnect();
});

test('leaves the keyboard closed when the tab comes back without a tap on Search', () => {
  const field = connect();
  openSearch('(home)');
  searchShown(true);
  searchShown(false);
  searchShown(true);
  expect(field.openKeyboard).toHaveBeenCalledTimes(1);
  field.disconnect();
});
