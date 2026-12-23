import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';

import type { RootState } from '@/store/root';
import { scanPageChanged, type ScanPage } from '@/store/scan-slice';
import { selectScanPage } from '@/store/selectors';

export type Flatten = (page: ScanPage) => Promise<Pick<ScanPage, 'flat' | 'ratio'>>;

type Changes = Partial<Pick<ScanPage, 'photo' | 'photoRatio' | 'corners' | 'turns' | 'look'>>;

const sameWish = (a: ScanPage, b: ScanPage) =>
  a.photo === b.photo && a.corners === b.corners && a.turns === b.turns && a.look === b.look;

/**
 * Changes a page and makes its picture again. The old picture stays until the new one is ready. A
 * page can change again before that, and then only the last picture counts.
 */
export const remakePage =
  (id: string, changes: Changes, flatten: Flatten): ThunkAction<Promise<void>, RootState, unknown, UnknownAction> =>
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
