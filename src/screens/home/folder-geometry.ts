import { radius, space } from '@/theme/layout';

/** Where the front panel starts, below the tab and the top of the pages. */
export const FRONT_TOP = 44;
/** Where a folder's name starts. */
export const NAME_TOP = FRONT_TOP + 14;

type Card = {
  /** The card's top edge on the screen, which can be above it when Home is scrolled. */
  top: number;
  height: number;
  /** How much of the card shows above the one in front of it. */
  visible: number;
};

type Screen = { width: number; height: number; headerHeight: number };

export type FolderFrame = ReturnType<typeof folderFrame>;

/**
 * Where the parts of a folder are while it opens, in points from the top of the screen. `open` goes
 * from 0, the card on Home, to 1, the folder's own screen. Everything that moves reads this one
 * frame, so nothing can start late or drift from the rest.
 */
export function folderFrame(open: number, card: Card, screen: Screen) {
  'worklet';
  const between = (from: number, to: number) => from + (to - from) * open;
  const cardBottom = card.top + card.height;
  // The rounded corners end up just off the screen.
  const bottom = between(cardBottom, screen.height + radius.folder);
  return {
    /** The card is narrower than the screen by the margin on both sides. */
    scaleX: between(1 - (space.md * 2) / screen.width, 1),
    front: between(card.top + FRONT_TOP, -radius.folder),
    /** The list comes up from under the bottom edge. */
    list: between(cardBottom, screen.headerHeight),
    bottom,
    /** How far the folders in front have been pushed. The next one ends just below the screen. */
    push: between(0, Math.max(0, screen.height - card.top - card.visible)),
  };
}
