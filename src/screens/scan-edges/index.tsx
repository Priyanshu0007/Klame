import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { PageCorners } from 'page-scanner';
import { useState } from 'react';
import { Alert, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  FadeIn,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button, RoundButton } from '@/components/button';
import { haptics } from '@/haptics';
import { between, largestMove, wholePicture } from '@/scan/corners';
import { remakePage } from '@/scan/remake-page';
import { findPage, flatten } from '@/scan/scan-files';
import { useAppDispatch, useAppSelector } from '@/store';
import type { ScanPage } from '@/store/scan-slice';
import { selectScanPage } from '@/store/selectors';
import { AlwaysDark, motion, palettes, pageEasing, paper, space } from '@/theme';

import { EdgeLines } from './edge-lines';
import { handleReach, Handles } from './handles';
import { Magnifier } from './magnifier';

const BAR_HEIGHT = 64;
/** Keeps the handles clear of the edge of the screen, where a swipe goes back. */
const SIDE_MARGIN = 32;
const HINT_HEIGHT = 44;
const ACTIONS_HEIGHT = 56 + space.md + 48;

const hints = {
  drag: 'Drag the corners to the edges of the page.',
  found: 'Page found. Drag a corner to correct it.',
  notFound: 'No page found. Drag the corners to its edges.',
};

type Props = {
  id: string;
  /** The picture was just taken and no page was found in it. */
  fresh?: boolean;
};

export function ScanEdges({ id, fresh }: Props) {
  const page = useAppSelector((state) => selectScanPage(state, id));
  return page ? (
    <AlwaysDark value>
      <EdgeEditor page={page} fresh={fresh} />
    </AlwaysDark>
  ) : null;
}

function EdgeEditor({ page, fresh }: { page: ScanPage; fresh?: boolean }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [hint, setHint] = useState(fresh ? hints.notFound : hints.drag);
  const [finding, setFinding] = useState(false);

  const top = insets.top + BAR_HEIGHT + space.md;
  const room = {
    width: window.width - SIDE_MARGIN * 2,
    height: window.height - top - HINT_HEIGHT - ACTIONS_HEIGHT - insets.bottom - space.xxxl,
  };
  const width = Math.round(Math.min(room.width, room.height * page.photoRatio));
  const height = Math.round(width / page.photoRatio);

  const corners = useSharedValue<PageCorners>(page.corners);
  const touched = useSharedValue({ x: 0, y: 0 });
  const moving = useSharedValue(0);
  const travel = useSharedValue(1);
  const journey = useSharedValue({ from: page.corners, to: page.corners });

  useAnimatedReaction(
    () => travel.get(),
    (along, before) => {
      if (before !== null && along !== before) corners.set(between(journey.get().from, journey.get().to, along));
    }
  );

  const moveTo = (to: PageCorners) => {
    journey.set({ from: corners.get(), to });
    travel.set(0);
    travel.set(withTiming(1, { duration: motion.page, easing: pageEasing }));
  };
  const grab = () => {
    'worklet';
    cancelAnimation(travel);
  };

  const findAgain = async () => {
    setFinding(true);
    const found = await findPage(page.photo).catch(() => undefined);
    setFinding(false);
    setHint(found ? hints.found : hints.notFound);
    if (found) moveTo(found);
    else haptics.attention();
  };

  const takeWhole = () => {
    setHint(hints.drag);
    moveTo(wholePicture);
  };

  const done = () => {
    const next = corners.get();
    if (largestMove(next, page.corners) > 0.0005) {
      dispatch(remakePage(page.id, { corners: next }, flatten)).catch(() => {
        haptics.failed();
        Alert.alert('The page could not be changed', 'Check that this phone has free space, then try again.');
      });
    }
    router.back();
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={[styles.bar, { paddingTop: insets.top + space.sm }]}>
        <RoundButton icon="close" label="Close without changes" variant="glass" color={paper} onPress={() => router.back()} />
        <AppText variant="rowName" accessibilityRole="header" maxFontSizeMultiplier={1.4} style={styles.title}>
          Fix the edges
        </AppText>
        <View style={styles.balance} />
      </View>

      <Animated.View
        entering={FadeIn.duration(motion.settle)}
        style={[
          styles.editor,
          {
            top: top + Math.max(0, (room.height - height) / 2) - handleReach,
            left: (window.width - width) / 2 - handleReach,
            width: width + handleReach * 2,
            height: height + handleReach * 2,
          },
        ]}>
        <View style={[styles.photo, { width, height }]}>
          <Image cachePolicy="memory" source={{ uri: page.photo }} contentFit="fill" style={StyleSheet.absoluteFill} />
          <EdgeLines corners={corners} width={width} height={height} color={paper} dim />
        </View>
        <Handles
          corners={corners}
          touched={touched}
          moving={moving}
          width={width}
          height={height}
          color={paper}
          onGrab={grab}
        />
        <Magnifier
          photo={page.photo}
          corners={corners}
          touched={touched}
          moving={moving}
          width={width}
          height={height}
          color={paper}
        />
      </Animated.View>

      <View style={[styles.below, { paddingBottom: insets.bottom + space.md }]}>
        <View style={styles.hint}>
          <AppText
            variant="label"
            tone="inkSecondary"
            accessibilityLiveRegion="polite"
            numberOfLines={2}
            maxFontSizeMultiplier={1.4}
            style={styles.centered}>
            {hint}
          </AppText>
        </View>
        <View style={styles.choices}>
          <View style={styles.choice}>
            <Button title="Find again" icon="findPage" variant="quiet" loading={finding} onPress={() => void findAgain()} />
          </View>
          <View style={styles.choice}>
            <Button title="Whole picture" icon="wholePicture" variant="quiet" onPress={takeWhole} />
          </View>
        </View>
        <Button title="Done" onPress={done} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palettes.dark.ground },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg },
  title: { flex: 1, textAlign: 'center' },
  // As wide as the button, so the title stays in the middle.
  balance: { width: 48 },
  // Larger than the picture: Android ignores touches outside a view's parent, and a handle at the
  // edge of the picture is half outside it.
  editor: { position: 'absolute' },
  photo: { position: 'absolute', left: handleReach, top: handleReach },
  below: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: space.xs, paddingHorizontal: space.xl },
  hint: { minHeight: HINT_HEIGHT, justifyContent: 'center' },
  centered: { textAlign: 'center' },
  choices: { flexDirection: 'row', gap: space.sm },
  choice: { flex: 1 },
});
