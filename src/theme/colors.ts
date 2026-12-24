import { createContext, use } from 'react';
import { useColorScheme } from 'react-native';

import type { FolderColor } from '@/store/types';

/** Text on folder colours, which look the same in both modes. */
export const folderInk = '#161B22';
/** Documents stay white in both modes. */
export const paper = '#FFFFFF';

const light = {
  ground: '#F1F3F5',
  panel: '#FFFFFF',
  ink: '#161B22',
  inkSecondary: '#596270',
  line: '#E2E5E9',
  action: '#161B22',
  onAction: '#FFFFFF',
  danger: '#C23A26',
  scrim: 'rgba(10, 13, 17, 0.46)',
};

export type Palette = typeof light;

const dark: Palette = {
  ground: '#0E1013',
  panel: '#181B20',
  ink: '#F2F4F6',
  inkSecondary: '#9BA4B0',
  line: '#292E35',
  action: '#F2F4F6',
  onAction: '#161B22',
  danger: '#FF8A75',
  scrim: 'rgba(0, 0, 0, 0.6)',
};

export const palettes = { light, dark };

/** `<AlwaysDark value>` makes everything inside it dark in both modes, such as the camera's controls. */
export const AlwaysDark = createContext(false);

export function useIsDark() {
  const scheme = useColorScheme();
  return use(AlwaysDark) || scheme === 'dark';
}

export function useColors(): Palette {
  return useIsDark() ? dark : light;
}

const folderFronts: Record<FolderColor, string> = {
  gold: '#F7BF4D',
  fern: '#78C998',
  tomato: '#F58463',
  sky: '#86B7F8',
  lilac: '#BDA3F4',
  stone: '#C9CDD3',
};

export const folderColorNames = Object.keys(folderFronts) as FolderColor[];

/** `back` is the folder's tab and rear panel; `night` sits behind documents in dark mode. */
export const folderColors = Object.fromEntries(
  folderColorNames.map((name) => {
    const front = folderFronts[name];
    return [name, { front, back: mix(front, folderInk, 0.78), night: mix(front, '#101216', 0.13) }];
  })
) as Record<FolderColor, { front: string; back: string; night: string }>;

/** The first colour no folder uses, so neighbours are easy to tell apart. */
export function nextFolderColor(used: FolderColor[]): FolderColor {
  return (
    folderColorNames.find((name) => !used.includes(name)) ??
    folderColorNames[used.length % folderColorNames.length]
  );
}

/** `share` of `color`, with the rest from `other`. Both are #RRGGBB. */
export function mix(color: string, other: string, share: number) {
  const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  const mixed = [1, 3, 5].map((at) =>
    Math.round(channel(color, at) * share + channel(other, at) * (1 - share))
      .toString(16)
      .padStart(2, '0')
  );
  return `#${mixed.join('')}`;
}
