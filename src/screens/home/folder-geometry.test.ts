import { radius, space } from '@/theme/layout';

import { folderFrame, FRONT_TOP } from './folder-geometry';

const screen = { width: 411, height: 923, headerHeight: 214 };
const card = { top: 294, height: 200, visible: 117 };

describe('folderFrame', () => {
  it('starts exactly on the card', () => {
    expect(folderFrame(0, card, screen)).toEqual({
      scaleX: (screen.width - space.md * 2) / screen.width,
      front: card.top + FRONT_TOP,
      list: card.top + card.height,
      bottom: card.top + card.height,
      push: 0,
    });
  });

  it('ends on the folder screen, with the rounded corners out of sight', () => {
    expect(folderFrame(1, card, screen)).toEqual({
      scaleX: 1,
      front: -radius.folder,
      list: screen.headerHeight,
      bottom: screen.height + radius.folder,
      push: screen.height - card.top - card.visible,
    });
  });

  it.each([
    ['at rest', card.top],
    ['scrolled partly off the top', -80],
    ['low on the screen', 700],
  ])('leaves no gap between the folder and the one it pushes, %s', (_, top) => {
    for (let open = 0; open <= 1; open += 0.05) {
      const frame = folderFrame(open, { ...card, top }, screen);
      expect(frame.bottom).toBeGreaterThanOrEqual(top + card.visible + frame.push);
    }
  });

  it('never pulls the folders in front up when the next one is already below the screen', () => {
    expect(folderFrame(1, { ...card, top: 900 }, screen).push).toBe(0);
  });
});
