export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const radius = {
  paperRow: 4,
  paper: 7,
  folder: 22,
  panel: 30,
  sheet: 44,
  round: 999,
} as const;

/** Every page thumbnail in a list row is this wide. */
export const rowPageWidth = 52;
/** The smallest comfortable size for something you tap. */
export const touchSize = 48;
/** The tab bar the app draws on Android. `gap` is between it and the bottom safe area. */
export const floatingBar = { height: 64, gap: 8 } as const;
/** The strip at the left of the screen where a swipe goes back on iOS. */
export const edgeWidth = 24;
