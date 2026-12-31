/** The first item of a list that is on the screen, and where its top edge is. */
export type ListPlace = { index: number; top: number };

type Listener = {
  /** The folder's screen has drawn its files. */
  onReady: (id: string) => void;
  /** The folder's screen is gone. `place` is how far its list was scrolled. */
  onClosed: (id: string, place?: ListPlace) => void;
  /** The folder's screen is about to go because the folder is deleted. See `deleteOnceShut`. */
  onDelete: (id: string, remove: () => void) => boolean;
};

let listener: Listener | undefined;

/** What a folder's screen tells Home, which carries the folder to that screen and back. */
export const folderReady = (id: string) => listener?.onReady(id);
export const folderClosed = (id: string, place?: ListPlace) => listener?.onClosed(id, place);

/**
 * Has Home call `remove` once the folder has closed into its card, because a folder that is gone has
 * no card. False when Home did not open the folder and will not close it either.
 */
export const deleteOnceShut = (id: string, remove: () => void) =>
  listener?.onDelete(id, remove) ?? false;

export function listenToFolder(next: Listener) {
  listener = next;
  return () => {
    if (listener === next) listener = undefined;
  };
}
