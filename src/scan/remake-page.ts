import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';

import type { RootState } from '@/store/root';
import { scanPageChanged, type ScanPage } from '@/store/scan-slice';
import { selectScanPage } from '@/store/selectors';

export type Flatten = (page: ScanPage) => Promise<Pick<ScanPage, 'flat' | 'ratio'>>;

type Changes = Partial<Pick<ScanPage, 'photo' | 'photoRatio' | 'corners' | 'turns' | 'look'>>;

const sameWish = (a: ScanPage, b: ScanPage) =>
  a.photo === b.photo && a.corners === b.corners && a.turns === b.turns && a.look === b.look;

type Remake = ThunkAction<Promise<void>, RootState, unknown, UnknownAction>;

/**
 * Changes a page and makes its picture again. The old picture stays until the new one is ready. A
 * page can change again before that, and then only the last picture counts.
 */
export const remakePage =
  (id: string, changes: Changes, flatten: Flatten): Remake =>
  async (dispatch, getState) => {
    const before = selectScanPage(getState(), id);
    if (!before) return;
    dispatch(scanPageChanged({ id, changes }));
    const wanted = selectScanPage(getState(), id)!;
    const isLatest = () => {
      const now = selectScanPage(getState(), id);
      return now !== undefined && sameWish(now, wanted);
    };
    try {
      const made = await flatten(wanted);
      if (isLatest()) dispatch(scanPageChanged({ id, changes: made }));
    } catch (error) {
      // A newer picture is on its way, or the page is gone.
      if (!isLatest()) return;
      const { photo, photoRatio, corners, turns, look } = before;
      dispatch(scanPageChanged({ id, changes: { photo, photoRatio, corners, turns, look } }));
      throw error;
    }
  };

/** A quarter turn clockwise from how the page is now, so that quick taps add up. */
export const turnPage =
  (id: string, flatten: Flatten): Remake =>
  async (dispatch, getState) => {
    const page = selectScanPage(getState(), id);
    if (page) await dispatch(remakePage(id, { turns: (page.turns + 1) % 4 }, flatten));
  };
