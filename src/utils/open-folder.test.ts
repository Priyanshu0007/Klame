import { deleteOnceShut, folderClosed, folderReady, listenToFolder } from './open-folder';

const listen = () => {
  const heard = { onReady: jest.fn(), onClosed: jest.fn(), onDelete: jest.fn(() => true) };
  return { ...heard, stop: listenToFolder(heard) };
};

test('Home hears when a folder is ready and where its list was when it closed', () => {
  const home = listen();
  folderReady('a');
  folderClosed('a', { index: 3, top: 40 });
  expect(home.onReady).toHaveBeenCalledWith('a');
  expect(home.onClosed).toHaveBeenCalledWith('a', { index: 3, top: 40 });
  home.stop();
});

test('Home deletes the folder it closes, and says so', () => {
  const home = listen();
  const remove = jest.fn();
  expect(deleteOnceShut('a', remove)).toBe(true);
  expect(home.onDelete).toHaveBeenCalledWith('a', remove);
  expect(remove).not.toHaveBeenCalled();
  home.stop();
  expect(deleteOnceShut('a', remove)).toBe(false);
});

test('a Home that is gone hears nothing, and a folder does not mind', () => {
  const home = listen();
  home.stop();
  folderReady('a');
  folderClosed('a');
  expect(home.onReady).not.toHaveBeenCalled();
  expect(home.onClosed).not.toHaveBeenCalled();
});

test('a Home that goes after the next one came does not silence it', () => {
  const old = listen();
  const next = listen();
  old.stop();
  folderReady('a');
  expect(next.onReady).toHaveBeenCalledWith('a');
  next.stop();
});
