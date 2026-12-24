import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import Sortable from 'react-native-sortables';

import { Icon } from '@/components/icon';
import { PagePreview } from '@/components/page-image';
import { PressScale } from '@/components/press-scale';
import type { ScanPage } from '@/store/scan-slice';
import { motion, pressCurve, radius, space } from '@/theme';

const ITEM = { width: 48, height: 62 };
export const stripHeight = ITEM.height + space.md * 2;

type Props = {
  pages: ScanPage[];
  current: string;
  color: string;
  onSelect: (id: string) => void;
  onReorder: (ids: string[]) => void;
  onAdd: () => void;
};

/** All pages in their order. Touch and hold one to move it. */
export function PageStrip({ pages, current, color, onSelect, onReorder, onAdd }: Props) {
  const scroll = useAnimatedRef<Animated.ScrollView>();

  /** Moves a page one place, for those who cannot drag. */
  const shift = (index: number, by: 1 | -1) => {
    const ids = pages.map((page) => page.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(index + by, 0, moved);
    onReorder(ids);
  };

  return (
    <Animated.ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.content}>
      <Sortable.Grid
        rows={1}
        rowHeight={ITEM.height}
        columnGap={space.md}
        data={pages}
        keyExtractor={(page) => page.id}
        scrollableRef={scroll}
        autoScrollDirection="horizontal"
        overDrag="horizontal"
        overflow="visible"
        activeItemScale={1.12}
        inactiveItemOpacity={1}
        hapticsEnabled
        onDragEnd={({ data }) => onReorder(data.map((page) => page.id))}
        renderItem={({ item, index }) => (
          <Sortable.Touchable onTap={() => onSelect(item.id)}>
            <View
              accessible
              accessibilityRole="button"
              accessibilityLabel={`Page ${index + 1} of ${pages.length}`}
              accessibilityState={{ selected: item.id === current }}
              accessibilityActions={[
                { name: 'activate' },
                ...(index > 0 ? [{ name: 'earlier', label: 'Move earlier' }] : []),
                ...(index < pages.length - 1 ? [{ name: 'later', label: 'Move later' }] : []),
              ]}
              onAccessibilityAction={({ nativeEvent: { actionName } }) => {
                if (actionName === 'activate') onSelect(item.id);
                if (actionName === 'earlier') shift(index, -1);
                if (actionName === 'later') shift(index, 1);
              }}
              style={styles.item}>
              <PagePreview uri={item.flat} style={StyleSheet.absoluteFill} />
              <Animated.View
                style={[
                  styles.ring,
                  {
                    borderColor: color,
                    opacity: item.id === current ? 1 : 0,
                    transitionProperty: 'opacity',
                    transitionDuration: motion.press,
                    transitionTimingFunction: pressCurve,
                  },
                ]}
              />
            </View>
          </Sortable.Touchable>
        )}
      />
      <PressScale accessibilityLabel="Scan another page" onPress={onAdd} style={[styles.item, styles.add, { borderColor: color }]}>
        <Icon name="add" color={color} />
      </PressScale>
    </Animated.ScrollView>
  );
}

const RING = 4;

const styles = StyleSheet.create({
  strip: { flexGrow: 0, height: stripHeight },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.xl,
  },
  item: ITEM,
  ring: {
    position: 'absolute',
    top: -RING,
    left: -RING,
    right: -RING,
    bottom: -RING,
    borderWidth: 2,
    borderRadius: radius.paperRow + RING,
  },
  add: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.paperRow,
  },
});
