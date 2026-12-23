import Svg, { Path } from 'react-native-svg';

import { useColors } from '@/theme';

import { Icon, type IconName } from './icon';

export type Tab = {
  name: string;
  label: string;
  icon: IconName;
  /** The filled icon for the open tab. The font for these would add 1.5 MB. */
  filled?: string;
};

export const tabs: Tab[] = [
  {
    name: '(home)',
    label: 'Home',
    icon: 'folder',
    filled: 'M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8z',
  },
  {
    name: '(recent)',
    label: 'Recent',
    icon: 'recent',
    filled: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM15.3 16.71 11 12.41V7h2v4.59l3.71 3.71z',
  },
  { name: '(settings)', label: 'Settings', icon: 'settings' },
];

export const searchTab: Tab = { name: '(search)', label: 'Search', icon: 'search' };

/** Material symbols have wide margins, so this looks the same size as the icons on iOS. */
const ICON_SIZE = 26;

type TabIconProps = { tab: Tab; selected?: boolean; size?: number };

export function TabIcon({ tab, selected, size = ICON_SIZE }: TabIconProps) {
  const colors = useColors();
  if (!selected || !tab.filled) return <Icon name={tab.icon} color={colors.ink} size={size} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={tab.filled} fill={colors.ink} fillRule="evenodd" />
    </Svg>
  );
}

/** What every floating part of Android's tab and search bars is made of. */
export function useFloatingSurface() {
  const colors = useColors();
  return {
    backgroundColor: colors.panel,
    // The outline is for dark mode, where a shadow does not show.
    boxShadow: `0 0 0 1px ${colors.line}, 0 6px 24px rgba(10, 13, 17, 0.18)`,
  };
}
