import { arrivalFrame, riseLeft, splashFront, SPLASH_WIDTH } from './arrival-geometry';
import { FRONT_TOP } from './folder-geometry';

const screen = { width: 402, height: 874 };
const card = { left: 12, top: 160, width: 378, height: 200, corner: 22 };
const point = SPLASH_WIDTH / 1024;

/** Where the front of the card is on the screen. */
function front(progress: number, on = card) {
  const frame = arrivalFrame(progress, on, screen);
  return {
    left: on.left + frame.x,
    top: on.top + frame.y + FRONT_TOP * frame.scale,
    width: on.width * frame.scale,
    height: (on.height - FRONT_TOP + frame.extraHeight) * frame.scale,
    corner: frame.corner * frame.scale,
  };
}

describe('arrivalFrame', () => {
  it('starts exactly on the folder of the splash screen', () => {
    const at = front(0);
    expect(at.left).toBeCloseTo(screen.width / 2 - 272 * point);
    expect(at.top).toBeCloseTo(screen.height / 2 - 50 * point);
    expect(at.width).toBeCloseTo(splashFront.width * point);
    expect(at.height).toBeCloseTo(splashFront.height * point);
    expect(at.corner).toBeCloseTo(splashFront.corner * point);
  });

  it('starts there wherever the card is going', () => {
    expect(front(0, { ...card, top: 420, height: 220 })).toEqual(
      expect.objectContaining({ top: expect.closeTo(front(0).top), height: expect.closeTo(front(0).height) })
    );
  });

  it('ends on the card, with nothing left to undo', () => {
    expect(arrivalFrame(1, card, screen)).toEqual({
      x: 0,
      y: 0,
      scale: 1,
      corner: card.corner,
      extraHeight: 0,
      tucked: 1,
      raised: 1,
      colored: 1,
      labelled: 1,
    });
  });

  it('only raises the new back once the old one is out of sight', () => {
    for (let progress = 0; progress <= 1; progress += 0.05) {
      const { tucked, raised } = arrivalFrame(progress, card, screen);
      if (raised > 0) expect(tucked).toBe(1);
    }
  });
});

describe('riseLeft', () => {
  const firstTop = 277;

  it('starts every folder below the screen', () => {
    for (const index of [1, 2, 3]) {
      const top = firstTop + (index - 1) * 117;
      expect(top + riseLeft(0, index, firstTop, screen.height)).toBeGreaterThanOrEqual(screen.height);
    }
  });

  it('brings them all home at the same moment', () => {
    for (const index of [1, 2, 3]) expect(riseLeft(1, index, firstTop, screen.height)).toBe(0);
  });
});
