/** The first item of a list that is on the screen, and where its top edge is. */
export type ListPlace = { index: number; top: number };

type Listener = {
  /** The folder's screen has drawn its files. */
  onReady: (id: string) => void;
  /** The folder's screen is gone. `place` is how far its list was scrolled. */
  onClosed: (id: string, place?: ListPlace) => void;
};

let listener: Listener | undefined;

/** What a folder's screen tells Home, which carries the folder to that screen and back. */
export const folderReady = (id: string) => listener?.onReady(id);
export const folderClosed = (id: string, place?: ListPlace) => listener?.onClosed(id, place);

export function listenToFolder(next: Listener) {
  listener = next;
  return () => {
    if (listener === next) listener = undefined;
  };
}
