import { useIsFocused, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button, RoundButton } from '@/components/button';
import { confirmDelete } from '@/components/document-row';
import { EdgeSwipe } from '@/components/edge-swipe';
import { samePlace, type PageFrame, type Placement } from '@/components/page/zoom';
import { ZoomablePage, type PageHandle } from '@/components/page/zoomable-page';
import { useTab } from '@/components/shared-screen';
import { Sheet } from '@/components/sheet';
import { SheetRow } from '@/components/sheet-row';
import { MoveSheet } from '@/components/sheets/move-sheet';
import { NameSheet } from '@/components/sheets/name-sheet';
import { shareDocument } from '@/files/share-document';
import { fileExists } from '@/files/vault-files';
import { haptics } from '@/haptics';
import { useDocumentLook } from '@/hooks/use-document-look';
import { useLeaveWhenGone } from '@/hooks/use-leave-when-gone';
import { useAppDispatch, useAppSelector } from '@/store';
import { selectDocument } from '@/store/selectors';
import type { VaultDocument } from '@/store/types';
import { documentOpened, documentRemoved, documentRenamed } from '@/store/vault-slice';
import { motion, paper, radius, space, type } from '@/theme';
import { formatDate, formatSize } from '@/utils/format';
import { onPageRead } from '@/utils/page-read';

import { DetailsBar, detailsBarHeight } from './details-bar';
import { DetailsSheet } from './details-sheet';

const BAR_HEIGHT = 64;
const SIDE_MARGIN = 12;
const ACTIONS_HEIGHT = 56;
/** The largest the name and the details grow with the system's text size. */
const NAME_GROWTH = 1.3;
const DETAILS_GROWTH = 1.4;

type Props = {
  id: string;
  /** Opens what the paper says once the page has landed. */
  showDetails?: boolean;
};

export function DocumentScreen({ id, showDetails = false }: Props) {
  const document = useAppSelector((state) => selectDocument(state, id));
  useLeaveWhenGone(!document);
  return document ? <DocumentContents document={document} showDetails={showDetails} /> : null;
}

const appear = FadeIn.delay(motion.page * 0.5).duration(motion.settle);
const fade = { transitionProperty: 'opacity', transitionDuration: motion.settle } as const;

type OpenSheet = 'details' | 'more' | 'move' | 'rename' | null;

function DocumentContents({ document, showDetails }: { document: VaultDocument; showDetails: boolean }) {
  const { id } = document;
  const router = useRouter();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const { folder, isDark, ground, text } = useDocumentLook(document);
  const tab = useTab();
  // Everything but the page fades back in when the reading view closes.
  const isFocused = useIsFocused();
  const around = [fade, { opacity: isFocused ? 1 : 0 }];
  // The button lies on the page, so one touch can reach both.
  const isOpening = useRef(false);
  useEffect(() => {
    if (isFocused) isOpening.current = false;
  }, [isFocused]);
  const [page, setPage] = useState(0);
  const list = useRef<FlatList<number>>(null);
  const current = useRef<PageHandle>(null);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [hasFile] = useState(() => fileExists(document.file));

  // Marked as opened after the page has landed, so Recent does not reorder under it.
  useEffect(() => {
    const timer = setTimeout(() => dispatch(documentOpened({ id, at: Date.now() })), motion.page + 80);
    return () => clearTimeout(timer);
  }, [dispatch, id]);

  useEffect(() => {
    if (!showDetails) return;
    const timer = setTimeout(() => setSheet('details'), motion.page + 80);
    return () => clearTimeout(timer);
  }, [showDetails]);

  // The page that was read last is the one to come back to.
  useEffect(
    () =>
      onPageRead(id, (next) => {
        setPage(next);
        list.current?.scrollToIndex({ index: next, animated: false });
      }),
    [id]
  );

  const pages = Math.max(1, document.pageCount);

  const nameHeight = type.documentTitle.lineHeight * Math.min(window.fontScale, NAME_GROWTH);
  const detailsHeight = type.body.lineHeight * Math.min(window.fontScale, DETAILS_GROWTH);
  const below =
    space.lg + nameHeight + space.xs + detailsHeight + space.lg +
    detailsBarHeight(window.fontScale) + space.lg + ACTIONS_HEIGHT + space.md + insets.bottom;
  const areaTop = insets.top + BAR_HEIGHT;
  const areaHeight = Math.max(200, window.height - areaTop - below);
  const pageWidth = Math.min(window.width - SIDE_MARGIN * 2, areaHeight * document.pageRatio, 720);
  const pageHeight = pageWidth / document.pageRatio;
  const frame: PageFrame = {
    width: pageWidth,
    height: pageHeight,
    centerX: window.width / 2,
    centerY: areaTop + areaHeight / 2,
  };
  const pageLeft = frame.centerX - pageWidth / 2;
  const pageTop = frame.centerY - pageHeight / 2;
  const room = { left: 0, right: window.width, top: areaTop, bottom: areaTop + areaHeight };

  // Only iOS has an edge swipe for the pages to wait for.
  const paging = Gesture.Native().enabled(Platform.OS === 'ios');

  const close = () => setSheet(null);
  const goBack = () => router.back();
  const read = (pinched?: Placement) => {
    if (isOpening.current) return;
    isOpening.current = true;
    // Measured from the screen's top left, as the reading view gives the page another frame.
    const origin = { width: window.width, height: 0, centerX: 0, centerY: 0 };
    const place = pinched && samePlace(pinched, frame, origin);
    const zoom = place ? `&scale=${place.scale}&x=${place.x}&y=${place.y}` : '';
    router.navigate(`/${tab}/document/read/${id}?page=${page}${zoom}` as Href);
    // Back in its place by the time the reading view closes.
    if (pinched) setTimeout(() => current.current?.reset(), motion.page + motion.settle);
  };
  const share = () =>
    shareDocument(document).catch(() => {
      haptics.failed();
      Alert.alert('Could not share this file', 'Check that there is free space on this phone, then try again.');
    });
  const remove = () => {
    router.back();
    // The page needs its image until it has landed back in the list.
    setTimeout(() => dispatch(documentRemoved(id)), motion.page + 80);
  };

  return (
    <EdgeSwipe over={paging} onBack={goBack}>
      <View testID="document-screen" style={[styles.screen, { backgroundColor: ground }]}>
        {hasFile ? (
          <>
            <Animated.View entering={appear} pointerEvents="none" style={styles.behind}>
              {pages > 1 && (
                <View
                  style={[
                    styles.nextPage,
                    {
                      left: pageLeft + 4,
                      top: pageTop + 4,
                      width: pageWidth,
                      height: pageHeight,
                      opacity: isDark ? 0.3 : 0.6,
                    },
                  ]}
                />
              )}
            </Animated.View>
            {/* Not a FlashList: the first page has to be on screen in the first frame, or the page
                flying in from the list has nowhere to land. */}
            <GestureDetector gesture={paging}>
              <FlatList
                ref={list}
                data={Array.from({ length: pages }, (_, index) => index)}
                keyExtractor={String}
                horizontal
                pagingEnabled
                scrollEnabled={pages > 1}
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
                    ref={item === page ? current : undefined}
                    document={document}
                    index={item}
                    frame={frame}
                    room={room}
                    current={item === page}
                    onTap={() => read()}
                    onPinched={read}
                    onDismiss={goBack}>
                    <Animated.View entering={appear} style={styles.expand}>
                      <Animated.View style={around}>
                        <RoundButton
                          icon="expand"
                          label="Read full screen"
                          variant="folder"
                          onPress={() => read()}
                        />
                      </Animated.View>
                    </Animated.View>
                  </ZoomablePage>
                )}
              />
            </GestureDetector>
          </>
        ) : (
          <View style={[styles.missing, { top: areaTop, height: areaHeight }]}>
            <AppText variant="folderName" style={[styles.centered, { color: text }]}>
              This file is no longer on this phone
            </AppText>
            <Button
              title="Remove from Klame"
              variant="danger"
              onPress={() => {
                haptics.removed();
                remove();
              }}
            />
          </View>
        )}

        <Animated.View entering={appear} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <Animated.View pointerEvents="box-none" style={[styles.around, around]}>
            <View
              pointerEvents="box-none"
              style={[styles.bar, { paddingTop: insets.top + space.sm }]}>
              <RoundButton icon="back" label="Back" variant="glass" color={text} onPress={goBack} />
              {pages > 1 && hasFile && (
                <AppText variant="label" style={{ color: text }}>
                  {page + 1} of {pages}
                </AppText>
              )}
            </View>

            <View
              pointerEvents="box-none"
              style={[styles.details, { paddingBottom: insets.bottom + space.md }]}>
              <View pointerEvents="none" style={styles.titles}>
                <AppText
                  variant="documentTitle"
                  accessibilityRole="header"
                  numberOfLines={1}
                  // Copies often differ only in their last word, so that stays in view.
                  ellipsizeMode="middle"
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                  maxFontSizeMultiplier={NAME_GROWTH}
                  style={{ color: text }}>
                  {document.name}
                </AppText>
                <AppText numberOfLines={1} maxFontSizeMultiplier={DETAILS_GROWTH} style={{ color: text }}>
                  Added {formatDate(document.addedAt)}, {formatSize(document.size)}
                  {folder ? `, in ${folder.name}` : ''}
                </AppText>
              </View>
              {(hasFile || document.details) && (
                <DetailsBar document={document} color={text} onOpen={() => setSheet('details')} />
              )}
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
                    size={ACTIONS_HEIGHT}
                    onPress={() => setSheet('move')}
                  />
                  <RoundButton
                    icon="more"
                    label="More"
                    variant="glass"
                    color={text}
                    size={ACTIONS_HEIGHT}
                    onPress={() => setSheet('more')}
                  />
                </View>
              )}
            </View>
          </Animated.View>
        </Animated.View>

        <DetailsSheet open={sheet === 'details'} document={document} onClose={close} />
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
        <NameSheet
          open={sheet === 'rename'}
          title="Rename file"
          label="File name"
          name={document.name}
          onSave={(name) => dispatch(documentRenamed({ id, name }))}
          onClose={close}
        />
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
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
  },
  around: { flex: 1 },
  expand: { position: 'absolute', right: space.md, bottom: space.md },
  details: { marginTop: 'auto', gap: space.lg, paddingHorizontal: space.xl },
  titles: { gap: space.xs },
  actions: { flexDirection: 'row', gap: 10 },
  share: { flex: 1 },
  more: { paddingTop: space.lg },
});
