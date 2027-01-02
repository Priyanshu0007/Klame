import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { PressScale } from '@/components/press-scale';
import { readPaper } from '@/details';
import { leftToCheck, summaryOf } from '@/details/show';
import { useToday } from '@/hooks/use-today';
import { useAppSelector } from '@/store';
import type { VaultDocument } from '@/store/types';
import { folderInk, radius, space, type } from '@/theme';

/** The largest its text grows with the system's text size. */
const GROWTH = 1.4;
const PADDING = 6;

/** Always has room for two lines, so the page does not move when the last line is checked. */
export const detailsBarHeight = (fontScale: number) =>
  (type.label.lineHeight + type.meta.lineHeight) * Math.min(fontScale, GROWTH) + PADDING * 2;

type Props = { document: VaultDocument; color: string; onOpen: () => void };

/** The one thing that matters about a paper, and the way to everything else it says. */
export function DetailsBar({ document, color, onOpen }: Props) {
  const { id, details } = document;
  const { fontScale } = useWindowDimensions();
  const today = useToday();
  const progress = useAppSelector((state) => state.reading.papers[id]);
  const isReading = progress === 'waiting' || progress === 'reading';
  const isNew = !details && !isReading && progress !== 'failed';
  const toCheck = details && !isReading ? leftToCheck(details) : 0;
  const summary = details && summaryOf(details, today);

  const title = isReading
    ? 'Reading details…'
    : isNew
      ? 'Read details'
      : (summary ?? (details ? 'Add details' : 'Could not read this paper'));
  const note = toCheck > 0 ? `${toCheck} to check` : null;

  return (
    <PressScale
      accessibilityLabel={note ? `${title}, ${note}` : title}
      accessibilityState={{ busy: isReading, disabled: isReading }}
      onPress={isReading ? undefined : isNew ? () => readPaper(id) : onOpen}
      style={[
        styles.bar,
        {
          height: detailsBarHeight(fontScale),
          backgroundColor: color === folderInk ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.14)',
        },
      ]}>
      <View style={styles.icon}>
        {isReading ? <ActivityIndicator color={color} /> : <Icon name="details" color={color} size={20} />}
      </View>
      <View style={styles.text}>
        <AppText
          variant="label"
          numberOfLines={1}
          // The day is at the end, and is what it is about.
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          maxFontSizeMultiplier={GROWTH}
          style={{ color }}>
          {title}
        </AppText>
        {note && (
          <AppText variant="meta" numberOfLines={1} maxFontSizeMultiplier={GROWTH} style={{ color }}>
            {note}
          </AppText>
        )}
      </View>
      {!isReading && !isNew && <Icon name="forward" color={color} size={14} />}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.lg,
    borderRadius: radius.folder,
    borderCurve: 'continuous',
  },
  icon: { width: 24, alignItems: 'center' },
  text: { flex: 1 },
});
