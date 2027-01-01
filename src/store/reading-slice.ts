import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { vaultCleared } from './vault-slice';

/** Never written. A paper that was being read when the app stopped can be read again by hand. */
export type ReadingState = {
  papers: Record<string, 'waiting' | 'reading' | 'failed'>;
  /** The papers that were last added, which the card above the tab bar is about. */
  card: { ids: string[] } | null;
};

const nothing: ReadingState = { papers: {}, card: null };

const readingSlice = createSlice({
  name: 'reading',
  initialState: nothing,
  reducers: {
    readingQueued(state, { payload }: PayloadAction<{ ids: string[]; card: boolean }>) {
      const { ids, card } = payload;
      if (card) {
        const isBusy = state.card?.ids.some((id) => state.papers[id] === 'waiting' || state.papers[id] === 'reading');
        state.card = { ids: isBusy && state.card ? [...state.card.ids, ...ids] : ids };
      }
      for (const id of ids) state.papers[id] = 'waiting';
    },
    readingStarted(state, { payload }: PayloadAction<string>) {
      state.papers[payload] = 'reading';
    },
    readingEnded(state, { payload }: PayloadAction<{ id: string; failed: boolean }>) {
      if (payload.failed) state.papers[payload.id] = 'failed';
      else delete state.papers[payload.id];
    },
    cardClosed(state) {
      state.card = null;
    },
  },
  extraReducers: (builder) => builder.addCase(vaultCleared, () => nothing),
});

export const { readingQueued, readingStarted, readingEnded, cardClosed } = readingSlice.actions;
export const readingReducer = readingSlice.reducer;
