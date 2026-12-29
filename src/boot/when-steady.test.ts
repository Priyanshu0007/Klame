import { whenSteady } from './when-steady';

/** Plays frames that take the given times, and tells after how many of them it began. */
function beganAfter(durations: number[]) {
  let next: FrameRequestCallback | undefined;
  const real = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) => {
    next = callback;
    return 0;
  };
  try {
    let began = false;
    whenSteady(() => (began = true));
    let now = 1000;
    for (const [at, duration] of [0, ...durations].entries()) {
      now += duration;
      const frame = next;
      next = undefined;
      frame?.(now);
      if (began) return at;
    }
    return null;
  } finally {
    globalThis.requestAnimationFrame = real;
  }
}

describe('whenSteady', () => {
  it('begins after three frames when they are on time', () => {
    expect(beganAfter([16, 16, 16, 16])).toBe(3);
    expect(beganAfter([8, 8, 8])).toBe(3);
  });

  it('counts again after a late frame', () => {
    expect(beganAfter([16, 16, 300, 16, 16, 16])).toBe(6);
  });

  it('does not wait forever for a phone that cannot keep up', () => {
    expect(beganAfter(Array(20).fill(100))).toBe(7);
  });
});
