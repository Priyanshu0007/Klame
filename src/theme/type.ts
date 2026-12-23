import type { TextStyle } from 'react-native';

const regular = 'Archivo-Regular';
const semibold = 'Archivo-SemiBold';
const expanded = 'ArchivoExpanded-Bold';

export const type = {
  screenTitle: { fontFamily: expanded, fontSize: 36, lineHeight: 42, letterSpacing: -0.8 },
  documentTitle: { fontFamily: expanded, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  folderName: { fontFamily: expanded, fontSize: 25, lineHeight: 30, letterSpacing: -0.5 },
  rowName: { fontFamily: semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.15 },
  button: { fontFamily: semibold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: regular, fontSize: 16, lineHeight: 23 },
  label: { fontFamily: semibold, fontSize: 14, lineHeight: 19 },
  tab: { fontFamily: semibold, fontSize: 12, lineHeight: 16 },
  meta: { fontFamily: regular, fontSize: 14, lineHeight: 19, fontVariant: ['tabular-nums'] },
} as const satisfies Record<string, TextStyle>;
