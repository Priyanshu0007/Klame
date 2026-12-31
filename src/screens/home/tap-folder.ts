export type Opening = {
  id: string;
  /** `landed` is while the folder's own screen is in front. */
  phase: 'opening' | 'landed' | 'closing';
  /** The movement is over, but the folder's screen may still be drawing. */
  arrived?: boolean;
  /** It is deleted once it is shut. */
  deleted?: boolean;
};

/** What a tap on a folder's card does, given the folder that is already moving or open. */
export function tapFolder(current: Opening | null, id: string): 'open' | 'wait' | 'ignore' {
  if (!current) return 'open';
  // On Android taps still reach the cards under an open folder, until its own screen is in front.
  if (current.phase !== 'closing') return 'ignore';
  // One folder moves at a time. Another one starts when this one is shut.
  return current.id === id ? 'open' : 'wait';
}
