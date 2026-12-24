import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { PressScale } from '@/components/press-scale';
import { space, touchSize } from '@/theme';

export type Tool = { icon: IconName; title: string; label: string; onPress: () => void };

export const toolsHeight = 60;

/** What can be done to the page in view. */
export function Tools({ tools, color }: { tools: Tool[]; color: string }) {
  return (
    <View style={styles.tools}>
      {tools.map(({ icon, title, label, onPress }) => (
        <PressScale key={title} accessibilityLabel={label} onPress={onPress} style={styles.tool}>
          <Icon name={icon} color={color} />
          <AppText variant="tab" numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ color }}>
            {title}
          </AppText>
        </PressScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tools: { height: toolsHeight, flexDirection: 'row', justifyContent: 'center', paddingHorizontal: space.md },
  tool: {
    flex: 1,
    maxWidth: 84,
    minHeight: touchSize,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
});
