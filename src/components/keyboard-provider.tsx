import type { ReactNode } from 'react';

/** iOS moves its own search bar with the keyboard, so it needs nothing here. */
export function KeyboardProvider({ children }: { children: ReactNode }) {
  return children;
}
