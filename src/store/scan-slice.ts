import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { PageCorners, PageLook } from 'page-scanner';

export type ScanPage = {
  id: string;
  /** A page is flattened and goes into the PDF. A photo is kept as it was taken. */
  kind: 'page' | 'photo';
  /** The picture from the camera. */
  photo: string;
  /** Width divided by height of the upright photo. */
  photoRatio: number;
  corners: PageCorners;
  /** Quarter turns clockwise. */
  turns: number;
  look: PageLook;
  /** The picture that is shown and saved. */
  flat: string;
  ratio: number;
};

export type ScanState = {
  pages: ScanPage[];
  /** Null until someone types one. */
  name: string | null;
  look: PageLook;
};

const initialState: ScanState = { pages: [], name: null, look: 'clean' };

/** Pages waiting to be saved. Kept in memory only: their pictures are removed at the next launch. */
const scanSlice = createSlice({
  name: 'scan',
  initialState,
  reducers: {
    scanPageAdded(state, { payload }: PayloadAction<ScanPage>) {
      state.pages.push(payload);
    },
    scanPageChanged(
      state,
      { payload }: PayloadAction<{ id: string; changes: Partial<Omit<ScanPage, 'id' | 'kind'>> }>
    ) {
      const page = state.pages.find((p) => p.id === payload.id);
      if (!page) return;
      Object.assign(page, payload.changes);
      if (payload.changes.look) state.look = payload.changes.look;
    },
    scanPageRemoved(state, { payload }: PayloadAction<string>) {
      state.pages = state.pages.filter((p) => p.id !== payload);
    },
    /** Pages that are not in the list go last. */
    scanPagesOrdered(state, { payload }: PayloadAction<string[]>) {
      const place = (page: ScanPage) => {
        const index = payload.indexOf(page.id);
        return index === -1 ? payload.length : index;
      };
      state.pages.sort((a, b) => place(a) - place(b));
    },
    scanNamed(state, { payload }: PayloadAction<string>) {
      state.name = payload;
    },
    scanCleared: (state) => ({ ...initialState, look: state.look }),
  },
});

export const {
  scanPageAdded,
  scanPageChanged,
  scanPageRemoved,
  scanPagesOrdered,
  scanNamed,
  scanCleared,
} = scanSlice.actions;
export const scanReducer = scanSlice.reducer;
