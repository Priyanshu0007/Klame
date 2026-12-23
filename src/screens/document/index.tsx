import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button, RoundButton } from '@/components/button';
import { confirmDelete } from '@/components/document-row';
import { EdgeSwipe } from '@/components/edge-swipe';
import { Sheet } from '@/components/sheet';
import { SheetRow } from '@/components/sheet-row';
import { MoveSheet } from '@/components/sheets/move-sheet';
import { shareDocument } from '@/files/share-document';
import { fileExists } from '@/files/vault-files';
import { useAppDispatch, useAppSelector } from '@/store';
import { selectDocument, selectFolder } from '@/store/selectors';
import type { VaultDocument } from '@/store/types';
import { documentOpened, documentRemoved } from '@/store/vault-slice';
import { folderColors, folderInk, motion, palettes, paper, radius, space, useIsDark } from '@/theme';
import { formatDate, formatSize } from '@/utils/format';

import { RenameSheet } from './rename-sheet';
import { ZoomablePage } from './zoomable-page';

const BAR_HEIGHT = 64;
/** Room under the page for the name, details and buttons. */
const DETAILS_HEIGHT = 262;
const SIDE_MARGIN = 43;

export function DocumentScreen({ id }: { id: string }) {
  const document = useAppSelector((state) => selectDocument(state, id));
  return document ? <DocumentContents document={document} /> : null;
}

const appear = FadeIn.delay(motion.page * 0.5).duration(motion.settle);

type ChromeProps = { hidden: boolean; style: StyleProp<ViewStyle>; children: ReactNode };

/** Everything around the page. Fades away while the page is zoomed. */
function Chrome({ hidden, style, children }: ChromeProps) {
  return (
    <Animated.View entering={appear} pointerEvents="box-none" style={style}>
      <Animated.View
        pointerEvents={hidden ? 'none' : 'box-none'}
        style={[styles.chrome, chromeFade, { opacity: hidden ? 0 : 1 }]}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

const chromeFade = { transitionProperty: 'opacity', transitionDuration: motion.settle } as const;

type OpenSheet = 'more' | 'move' | 'rename' | null;

function DocumentContents({ document }: { document: VaultDocument }) {
  const { id } = document;
  const router = useRouter();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const isDark = useIsDark();
  const folder = useAppSelector((state) => selectFolder(state, document.folderId));
  const [page, setPage] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [hasFile] = useState(() => fileExists(document.file));

  // Marked as opened after the page has landed, so Recent does not reorder under it.
  useEffect(() => {
    const timer = setTimeout(() => dispatch(documentOpened({ id, at: Date.now() })), motion.page + 80);
    return () => clearTimeout(timer);
  }, [dispatch, id]);

  const { front, night } = folderColors[folder?.color ?? 'stone'];
  const text = isDark ? palettes.dark.ink : folderInk;
  const pages = Math.max(1, document.pageCount);

  const areaTop = insets.top + BAR_HEIGHT;
  const areaHeight = Math.max(200, window.height - areaTop - DETAILS_HEIGHT - insets.bottom);
  const pageWidth = Math.min(window.width - SIDE_MARGIN * 2, areaHeight * document.pageRatio, 560);
  const pageHeight = pageWidth / document.pageRatio;
  const frame = {
    width: pageWidth,
    height: pageHeight,
    centerX: window.width / 2,
    centerY: areaTop + pageHeight / 2,
  };

  // Only iOS has an edge swipe for the pages to wait for.
  const paging = Gesture.Native().enabled(Platform.OS === 'ios');

  const close = () => setSheet(null);
  const goBack = () => router.back();
  const share = () =>
    shareDocument(document).catch(() =>
      Alert.alert('Could not share this file', 'Check that there is free space on this phone, then try again.')
    );
  const remove = () => {
    router.back();
    // The page needs its image until it has landed back in the list.
    setTimeout(() => dispatch(documentRemoved(id)), motion.page + 80);
  };

  return (
    <EdgeSwipe enabled={!zoomed} over={paging} onBack={goBack}>
      <View style={[styles.screen, { backgroundColor: isDark ? night : front }]}>
        {hasFile ? (
          <>
            <Animated.View entering={appear} pointerEvents="none" style={styles.behind}>
              {pages > 1 && (
                <Animated.View
                  style={[
                    styles.nextPage,
                    {
                      left: frame.centerX - pageWidth / 2 + 6,
                      top: areaTop + 4,
                      width: pageWidth,
                      height: pageHeight,
                      opacity: zoomed ? 0 : isDark ? 0.3 : 0.6,
                    },
                  ]}
                />
              )}
            </Animated.View>
            {/* Not a FlashList: the first page has to be on screen in the first frame, or the page
                flying in from the list has nowhere to land. */}
            <GestureDetector gesture={paging}>
              <FlatList
                data={Array.from({ length: pages }, (_, index) => index)}
                keyExtractor={String}
                horizontal
                pagingEnabled
                scrollEnabled={!zoomed && pages > 1}
                showsHorizontalScrollIndicator={false}
                initialNumToRender={1}
                maxToRenderPerBatch={2}
                windowSize={3}
                getItemLayout={(_, index) => ({
                  length: window.width,
                  offset: window.width * index,
                  index,
                })}
                onMomentumScrollEnd={(event) =>
                  setPage(Math.round(event.nativeEvent.contentOffset.x / window.width))
                }
                style={StyleSheet.absoluteFill}
                renderItem={({ item }) => (
                  <ZoomablePage
                    document={document}
                    index={item}
                    frame={frame}
                    onZoomChange={setZoomed}
                    onDismiss={goBack}
                  />
                )}
              />
            </GestureDetector>
          </>
        ) : (
          <View style={[styles.missing, { top: areaTop, height: areaHeight }]}>
            <AppText variant="folderName" style={[styles.centered, { color: text }]}>
              This file is no longer on this phone
            </AppText>
            <Button title="Remove from Klame" variant="danger" onPress={remove} />
          </View>
        )}

        <Chrome hidden={zoomed} style={[styles.bar, { paddingTop: insets.top + space.sm }]}>
          <View style={styles.barRow}>
            <RoundButton icon="back" label="Back" variant="glass" color={text} onPress={goBack} />
            {pages > 1 && hasFile && (
              <AppText variant="label" style={{ color: text }}>
                {page + 1} of {pages}
              </AppText>
            )}
          </View>
        </Chrome>

        <Chrome
          hidden={zoomed}
          style={[styles.details, { paddingBottom: insets.bottom + space.md }]}>
          <View pointerEvents="none" style={styles.titles}>
            <AppText
              variant="documentTitle"
              accessibilityRole="header"
              numberOfLines={2}
              maxFontSizeMultiplier={1.3}
              style={{ color: text }}>
              {document.name}
            </AppText>
            <AppText maxFontSizeMultiplier={1.4} style={{ color: text }}>
              Added {formatDate(document.addedAt)}, {formatSize(document.size)}
              {folder ? `\nIn ${folder.name}` : ''}
            </AppText>
          </View>
          {hasFile && (
            <View style={styles.actions}>
              <View style={styles.share}>
                <Button
                  title="Share"
                  icon="share"
                  variant={isDark ? 'action' : 'folder'}
                  onPress={share}
                />
              </View>
              <RoundButton
                icon="move"
                label="Move to another folder"
                variant="glass"
                color={text}
                size={56}
                onPress={() => setSheet('move')}
              />
              <RoundButton
                icon="more"
                label="More"
                variant="glass"
                color={text}
                size={56}
                onPress={() => setSheet('more')}
              />
            </View>
          )}
        </Chrome>

        <Sheet open={sheet === 'more'} onClose={close}>
          <View style={styles.more}>
            <SheetRow title="Rename" icon="edit" onPress={() => setSheet('rename')} />
            <SheetRow
              title="Delete"
              icon="delete"
              danger
              onPress={() => {
                close();
                confirmDelete(document, remove);
              }}
            />
          </View>
        </Sheet>
        <MoveSheet open={sheet === 'move'} document={document} onClose={close} />
        <RenameSheet open={sheet === 'rename'} document={document} onClose={close} />
      </View>
    </EdgeSwipe>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  behind: StyleSheet.absoluteFill,
  nextPage: {
    position: 'absolute',
    backgroundColor: paper,
    borderRadius: radius.paper,
    transform: [{ rotate: '2.2deg' }],
  },
  missing: {
    position: 'absolute',
    left: space.xxxl,
    right: space.xxxl,
    justifyContent: 'center',
    gap: space.xl,
  },
  centered: { textAlign: 'center' },
  chrome: { gap: space.xl },
  bar: { paddingHorizontal: space.lg },
  barRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  details: { marginTop: 'auto', paddingHorizontal: space.xl },
  titles: { gap: space.sm },
  actions: { flexDirection: 'row', gap: 10 },
  share: { flex: 1 },
  more: { paddingTop: space.lg },
});
