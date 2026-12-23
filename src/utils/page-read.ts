type Listener = (page: number) => void;

const listeners = new Map<string, Listener>();

/** Tells the document behind the reading view which page is open, so it can show the same one. */
export function pageRead(documentId: string, page: number) {
  listeners.get(documentId)?.(page);
}

export function onPageRead(documentId: string, next: Listener) {
  listeners.set(documentId, next);
  return () => {
    if (listeners.get(documentId) === next) listeners.delete(documentId);
  };
}
