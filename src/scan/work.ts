/** Counts work that has started, for whatever has to wait until it is over. */
export function createWork() {
  const running = new Set<Promise<unknown>>();
  return {
    track<T>(work: Promise<T>): Promise<T> {
      const tracked = work.finally(() => running.delete(tracked));
      running.add(tracked);
      return tracked;
    },
    count: () => running.size,
    /** Waits for work that starts in the meantime as well. */
    async settled() {
      while (running.size > 0) await Promise.allSettled(running);
    },
  };
}
