import type { PageLook } from 'page-scanner';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { PagePreview } from '@/components/page-image';
import { PressScale } from '@/components/press-scale';
import { Sheet } from '@/components/sheet';
import { previewLook } from '@/scan/scan-files';
import type { ScanPage } from '@/store/scan-slice';
import { motion, pressCurve, radius, space, useColors } from '@/theme';

const looks: { value: PageLook; label: string }[] = [
  { value: 'original', label: 'Original' },
  { value: 'clean', label: 'Clean' },
  { value: 'mono', label: 'Black and white' },
];
/** The long side of a preview in pixels: sharp at the size it is shown. */
const PREVIEW_SIZE = 480;

type Props = {
  open: boolean;
  page: ScanPage;
  /** How many other pages could have the same look. */
  others: number;
  onChoose: (look: PageLook) => void;
  onUseForAll: () => void;
  onClose: () => void;
};

export function LookSheet({ open, onClose, ...choice }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="How should it look?">
      <Looks {...choice} />
    </Sheet>
  );
}

/** Mounted only while the sheet is open, so no preview is made before it is needed. */
function Looks({ page, others, onChoose, onUseForAll }: Omit<Props, 'open' | 'onClose'>) {
  const colors = useColors();
  const [previews, setPreviews] = useState<Partial<Record<PageLook, string>>>({});
  const [shown] = useState(page);

  useEffect(() => {
    let current = true;
    for (const { value } of looks) {
      previewLook(shown, value, PREVIEW_SIZE)
        .then((uri) => {
          if (current) setPreviews((known) => ({ ...known, [value]: uri }));
        })
        // The choice still works without its picture.
        .catch(() => {});
    }
    return () => {
      current = false;
    };
  }, [shown]);

  return (
    <View style={styles.sheet}>
      <View accessibilityRole="radiogroup" style={styles.looks}>
        {looks.map(({ value, label }) => {
          const selected = value === page.look;
          return (
            <PressScale
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: selected }}
              onPress={() => onChoose(value)}
              style={styles.look}>
              <Animated.View
                style={[
                  styles.frame,
                  {
                    borderColor: selected ? colors.ink : 'transparent',
                    transitionProperty: 'borderColor',
                    transitionDuration: motion.press,
                    transitionTimingFunction: pressCurve,
                  },
                ]}>
                <PagePreview uri={previews[value] ?? page.flat} style={styles.preview} />
              </Animated.View>
              <AppText
                variant="label"
                tone={selected ? 'ink' : 'inkSecondary'}
                maxFontSizeMultiplier={1.4}
                style={styles.centered}>
                {label}
              </AppText>
            </PressScale>
          );
        })}
      </View>
      {others > 0 && <Button title="Use for all pages" variant="quiet" onPress={onUseForAll} />}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: space.xl },
  looks: { flexDirection: 'row', gap: space.md },
  look: { flex: 1, gap: space.sm },
  frame: { padding: 4, borderWidth: 2, borderRadius: radius.paperRow + 6 },
  preview: { width: '100%', aspectRatio: 0.75 },
  centered: { textAlign: 'center' },
});
