import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, FlatList, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { RoundButton } from '@/components/button';
import { EdgeSwipe } from '@/components/edge-swipe';
import { clampOffset, fitToWidth, samePlace, type Placement } from '@/components/page/zoom';
import { ZoomablePage, type PageHandle } from '@/components/page/zoomable-page';
import { useDocumentLook } from '@/hooks/use-document-look';
import { useLeaveWhenGone } from '@/hooks/use-leave-when-gone';
import { useAppSelector } from '@/store';
import { selectDocument } from '@/store/selectors';
import type { VaultDocument } from '@/store/types';
import { motion, space } from '@/theme';
import { pageRead } from '@/utils/page-read';

import { ZoomControls } from './zoom-controls';

const BAR_HEIGHT = 64;
/** The zoom pill with the space around it. */
const CONTROLS_HEIGHT = 80;

type Props = {
  id: string;
  firstPage: number;
  /** Where a pinch on the document left the page, measured from the screen's top left. */
  pinched?: Placement;
};

export function Reader({ id, ...props }: Props) {
  const document = useAppSelector((state) => selectDocument(state, id));
  useLeaveWhenGone(!document);
  return document ? <ReaderContents document={document} {...props} /> : null;
}

const appear = FadeIn.delay(motion.page * 0.5).duration(motion.settle);
const fade = { transitionProperty: 'opacity', transitionDuration: motion.settle } as const;

/** One document on the whole screen, as wide as it goes. */
function ReaderContents({ document, firstPage, pinched }: Omit<Props, 'id'> & { document: VaultDocument }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const { ground, text } = useDocumentLook(document);
  const pages = Math.max(1, document.pageCount);
  const [page, setPage] = useState(firstPage);
  const [controls, setControls] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const shownScale = useSharedValue(1);
  const current = useRef<PageHandle>(null);

  const room = {
    left: 0,
    right: window.width,
    top: insets.top + BAR_HEIGHT,
    bottom: window.height - insets.bottom - CONTROLS_HEIGHT,
  };
  const frame = fitToWidth(document.pageRatio, room);
  const [start] = useState(() => {
    if (!pinched) return undefined;
    const origin = { width: window.width, height: 0, centerX: 0, centerY: 0 };
    const placement = samePlace(pinched, origin, frame);
    // Fingers that stopped at about full width meant full width.
    if (placement.scale < 1.1) return undefined;
    return { ...placement, ...clampOffset(placement, placement.scale, frame, room) };
  });

  const [zoomed, setZoomed] = useState(start !== undefined);

  // Only iOS has an edge swipe for the pages to wait for.
  const paging = Gesture.Native().enabled(Platform.OS === 'ios');

  const goBack = () => {
    // One frame without the large drawing first, so only the shared page moves.
    setLeaving(true);
    requestAnimationFrame(() => router.back());
  };

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setLeaving(true);
      requestAnimationFrame(() => router.back());
      return true;
    });
    return () => back.remove();
  }, [router]);

  return (
    <EdgeSwipe enabled={!zoomed} over={paging} onBack={goBack}>
      <View style={[styles.screen, { backgroundColor: ground }]}>
        <GestureDetector gesture={paging}>
          <FlatList
            data={Array.from({ length: pages }, (_, index) => index)}
            keyExtractor={String}
            horizontal
            pagingEnabled
            scrollEnabled={!zoomed && pages > 1}
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={firstPage}
            initialNumToRender={1}
            maxToRenderPerBatch={2}
            windowSize={3}
            getItemLayout={(_, index) => ({
              length: window.width,
              offset: window.width * index,
              index,
            })}
            onMomentumScrollEnd={(event) => {
              const next = Math.round(event.nativeEvent.contentOffset.x / window.width);
              if (next === page) return;
              setPage(next);
              pageRead(document.id, next);
            }}
            style={StyleSheet.absoluteFill}
            renderItem={({ item }) => (
              <ZoomablePage
                ref={item === page ? current : undefined}
                document={document}
                index={item}
                frame={frame}
                room={room}
                current={item === page}
                start={item === firstPage ? start : undefined}
                shownScale={shownScale}
                leaving={leaving}
                onTap={() => setControls((shown) => !shown)}
                onZoomChange={setZoomed}
                onDismiss={goBack}
              />
            )}
          />
        </GestureDetector>

        {/* Stays when the controls are hidden, so the page never runs under the clock. */}
        <View style={[styles.clock, { height: insets.top, backgroundColor: ground }]} />

        <Animated.View entering={appear} pointerEvents="box-none" style={styles.top}>
          <Animated.View
            pointerEvents={controls ? 'auto' : 'none'}
            accessibilityElementsHidden={!controls}
            importantForAccessibility={controls ? 'auto' : 'no-hide-descendants'}
            style={[
              styles.bar,
              fade,
              { paddingTop: insets.top + space.sm, backgroundColor: ground, opacity: controls ? 1 : 0 },
            ]}>
            <RoundButton icon="close" label="Close" variant="glass" color={text} onPress={goBack} />
            <AppText
              variant="rowName"
              accessibilityRole="header"
              numberOfLines={1}
              ellipsizeMode="middle"
              maxFontSizeMultiplier={1.4}
              style={[styles.name, { color: text }]}>
              {document.name}
            </AppText>
            {/* As wide as the button, so the name stays in the middle. */}
            <View style={styles.count}>
              {pages > 1 && (
                <AppText
                  variant="label"
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                  style={{ color: text }}>
                  {page + 1} of {pages}
                </AppText>
              )}
            </View>
          </Animated.View>
        </Animated.View>

        <Animated.View
          entering={appear}
          pointerEvents="box-none"
          style={[styles.bottom, { bottom: insets.bottom + space.md }]}>
          <Animated.View
            pointerEvents={controls ? 'auto' : 'none'}
            accessibilityElementsHidden={!controls}
            importantForAccessibility={controls ? 'auto' : 'no-hide-descendants'}
            style={[fade, { opacity: controls ? 1 : 0 }]}>
            <ZoomControls
              scale={shownScale}
              onStep={(direction) => current.current?.step(direction)}
              onFit={() => current.current?.fit()}
            />
          </Animated.View>
        </Animated.View>
      </View>
    </EdgeSwipe>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  clock: { position: 'absolute', top: 0, left: 0, right: 0 },
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  name: { flex: 1, textAlign: 'center' },
  count: { minWidth: 48, alignItems: 'flex-end' },
  bottom: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
