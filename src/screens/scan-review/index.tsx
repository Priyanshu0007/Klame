import { Image } from 'expo-image';
import { impactAsync, ImpactFeedbackStyle, notificationAsync, NotificationFeedbackType } from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, FlatList, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button, RoundButton } from '@/components/button';
import { EdgeSwipe } from '@/components/edge-swipe';
import { Icon } from '@/components/icon';
import { PressScale } from '@/components/press-scale';
import { Sheet } from '@/components/sheet';
import { ChooseFolder, FAN_SIZE } from '@/components/sheets/choose-folder';
import { FolderEditor } from '@/components/sheets/folder-editor';
import { NameSheet } from '@/components/sheets/name-sheet';
import { useBackButton } from '@/hooks/use-back-button';
import { useFolderLook } from '@/hooks/use-document-look';
import { remakePage, turnPage } from '@/scan/remake-page';
import { defaultScanName, saveScan } from '@/scan/save-scan';
import { allMade, clearScans, flatten, saveDeps } from '@/scan/scan-files';
import { useAppDispatch, useAppSelector, useAppStore } from '@/store';
import {
  scanCleared,
  scanNamed,
  scanPageRemoved,
  scanPagesOrdered,
  type ScanPage,
} from '@/store/scan-slice';
import { selectDocuments, selectLikelyFolder } from '@/store/selectors';
import { documentsAdded } from '@/store/vault-slice';
import { motion, paper, radius, space } from '@/theme';
import { countLabel } from '@/utils/format';

import { LookSheet } from './look-sheet';
import { PageStrip, stripHeight } from './page-strip';
import { Tools, toolsHeight, type Tool } from './tools';

const BAR_HEIGHT = 64;
const SAVE_HEIGHT = 56;

type Props = {
  into?: string;
  /** The page to show first. The last one when missing. */
  at?: string;
};

export function ScanReview(props: Props) {
  const saved = useAppSelector((state) => state.scan.pages);
  // Keeps drawing the pages that were just saved while the screen leaves.
  const [pages, setPages] = useState(saved);
  if (saved.length > 0 && saved !== pages) setPages(saved);
  return pages.length > 0 ? <ReviewContents pages={pages} {...props} /> : null;
}

const appear = FadeIn.delay(80).duration(motion.settle);

type OpenSheet = 'look' | 'name' | 'folder' | 'new-folder' | null;

function ReviewContents({ pages, into, at }: Props & { pages: ScanPage[] }) {
  const router = useRouter();
  const store = useAppStore();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const { folder, isDark, ground, text } = useFolderLook(into);
  const typedName = useAppSelector((state) => state.scan.name);
  const name = typedName ?? defaultScanName(pages);

  const [currentId, setCurrentId] = useState(() => at ?? pages.at(-1)!.id);
  // The page after a deleted one takes its place.
  const [lastIndex, setLastIndex] = useState(0);
  const foundIndex = pages.findIndex((page) => page.id === currentId);
  const index = foundIndex === -1 ? Math.min(lastIndex, pages.length - 1) : foundIndex;
  const page = pages[index];
  if (foundIndex !== -1 && foundIndex !== lastIndex) setLastIndex(foundIndex);

  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [folderId, setFolderId] = useState('');
  const [saving, setSaving] = useState(false);
  const list = useRef<FlatList<ScanPage>>(null);

  const areaTop = insets.top + BAR_HEIGHT;
  const below = toolsHeight + stripHeight + SAVE_HEIGHT + space.md + insets.bottom;
  const areaHeight = Math.max(160, window.height - areaTop - below - space.md);
  const largest = { width: window.width - space.xxxl * 2, height: areaHeight - space.md };

  // Only iOS has an edge swipe for the pages to wait for.
  const paging = Gesture.Native().enabled(Platform.OS === 'ios');

  const scrollTo = (next: number, animated = true) =>
    list.current?.scrollToOffset({ offset: next * window.width, animated });
  const select = (id: string) => {
    setCurrentId(id);
    scrollTo(pages.findIndex((p) => p.id === id));
  };
  const reorder = (ids: string[]) => {
    dispatch(scanPagesOrdered(ids));
    // The page in view stays in view, wherever it went.
    scrollTo(ids.indexOf(page.id), false);
  };

  const closeSheet = () => {
    if (!saving) setSheet(null);
  };
  const scanMore = () => {
    if (!saving) router.dismissTo({ pathname: '/(home)/scan', params: into ? { into } : {} });
  };
  // Not a step back: after a page was taken again, that would open the camera to take it once more.
  useBackButton(scanMore);
  const retake = () =>
    router.dismissTo({ pathname: '/(home)/scan', params: { ...(into && { into }), retake: page.id } });

  const tell = () =>
    Alert.alert('The page could not be changed', 'Check that this phone has free space, then try again.');
  const change = (id: string, changes: Parameters<typeof remakePage>[1]) =>
    dispatch(remakePage(id, changes, flatten)).catch(tell);

  const remove = () => {
    const noun = page.kind === 'photo' ? 'photo' : 'page';
    Alert.alert(`Delete this ${noun}?`, undefined, [
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          dispatch(scanPageRemoved(page.id));
          if (pages.length === 1) scanMore();
          else if (index === pages.length - 1) scrollTo(index - 1);
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const save = async (target: string) => {
    if (saving) return;
    setSaving(true);
    await allMade();
    const state = store.getState();
    const existing = selectDocuments(state)
      .filter((d) => d.folderId === target)
      .map((d) => d.name);
    const { added, unsaved } = await saveScan(state.scan.pages, name, target, existing, saveDeps);
    if (added.length > 0) dispatch(documentsAdded(added));
    setSaving(false);
    setSheet(null);

    if (unsaved.length > 0) {
      void notificationAsync(NotificationFeedbackType.Error);
      // What was saved must not be saved again.
      for (const { id } of state.scan.pages) if (!unsaved.includes(id)) dispatch(scanPageRemoved(id));
      Alert.alert(
        `${countLabel(unsaved.length, 'page')} could not be saved`,
        'Your scan is still here. Free up some space on this phone, then save again.'
      );
      return;
    }
    void notificationAsync(NotificationFeedbackType.Success);
    dispatch(scanCleared());
    // Past the camera, to where scanning started.
    router.dismiss(2);
    setTimeout(clearScans, motion.page);
  };

  const askWhere = () => {
    if (into && folder) {
      void save(into);
      return;
    }
    setFolderId(selectLikelyFolder(store.getState())?.id ?? '');
    setSheet('folder');
  };

  const papers = pages.filter((p) => p.kind === 'page');
  /** All pages together are one file, and each photo is another. */
  const files = pages.length - papers.length + (papers.length > 0 ? 1 : 0);

  const tools: Tool[] = [
    ...(page.kind === 'page'
      ? [
          {
            icon: 'crop',
            title: 'Edges',
            label: 'Fix the edges',
            onPress: () => router.navigate({ pathname: '/(home)/scan/edges/[id]', params: { id: page.id } }),
          } as const,
        ]
      : []),
    {
      icon: 'rotate',
      title: 'Rotate',
      label: 'Turn a quarter to the right',
      onPress: () => void dispatch(turnPage(page.id, flatten)).catch(tell),
    },
    ...(page.kind === 'page'
      ? [{ icon: 'look', title: 'Look', label: 'Change how it looks', onPress: () => setSheet('look') } as const]
      : []),
    { icon: 'retake', title: 'Retake', label: 'Take it again', onPress: retake },
    { icon: 'delete', title: 'Delete', label: 'Delete', onPress: remove },
  ];

  return (
    <EdgeSwipe over={paging} onBack={scanMore}>
      <View pointerEvents={saving ? 'none' : 'auto'} style={[styles.screen, { backgroundColor: ground }]}>
        <GestureDetector gesture={paging}>
          <FlatList
            ref={list}
            data={pages}
            keyExtractor={(item) => item.id}
            horizontal
            pagingEnabled
            scrollEnabled={pages.length > 1}
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={index}
            windowSize={3}
            getItemLayout={(_, i) => ({ length: window.width, offset: window.width * i, index: i })}
            onMomentumScrollEnd={(event) => {
              const next = pages[Math.round(event.nativeEvent.contentOffset.x / window.width)];
              if (next) setCurrentId(next.id);
            }}
            style={[styles.pages, { top: areaTop, height: areaHeight }]}
            renderItem={({ item, index: i }) => {
              const width = Math.min(largest.width, largest.height * item.ratio);
              return (
                <View style={[styles.place, { width: window.width }]}>
                  <View
                    accessible
                    accessibilityRole="image"
                    accessibilityLabel={`Page ${i + 1} of ${pages.length}`}
                    style={[styles.page, { width, height: width / item.ratio }]}>
                    <Image
                      cachePolicy="memory"
                      source={{ uri: item.flat }}
                      contentFit="contain"
                      transition={motion.press}
                      style={StyleSheet.absoluteFill}
                    />
                  </View>
                </View>
              );
            }}
          />
        </GestureDetector>

        <Animated.View entering={appear} style={[styles.bar, { paddingTop: insets.top + space.sm }]}>
          <RoundButton
            icon="back"
            label="Scan more pages"
            variant={into ? 'glass' : 'panel'}
            color={text}
            onPress={scanMore}
          />
          <PressScale
            accessibilityLabel={`Name: ${name}. Change`}
            onPress={() => setSheet('name')}
            style={styles.name}>
            <AppText
              variant="rowName"
              numberOfLines={1}
              ellipsizeMode="middle"
              maxFontSizeMultiplier={1.4}
              style={[styles.nameText, { color: text }]}>
              {name}
            </AppText>
            <Icon name="edit" color={text} size={16} />
          </PressScale>
          <View style={styles.balance} />
        </Animated.View>

        <Animated.View entering={appear} style={[styles.below, { paddingBottom: insets.bottom + space.md }]}>
          <Tools tools={tools} color={text} />
          <PageStrip
            pages={pages}
            current={page.id}
            color={text}
            onSelect={select}
            onReorder={reorder}
            onAdd={scanMore}
          />
          <View style={styles.save}>
            <Button
              title={folder ? `Save to ${folder.name}` : 'Save'}
              variant={folder && !isDark ? 'folder' : 'action'}
              loading={saving && sheet !== 'folder'}
              onPress={askWhere}
            />
          </View>
        </Animated.View>

        {page.kind === 'page' && (
          <LookSheet
            open={sheet === 'look'}
            page={page}
            others={papers.length - 1}
            onChoose={(look) => {
              void impactAsync(ImpactFeedbackStyle.Light);
              void change(page.id, { look });
            }}
            onUseForAll={() => {
              setSheet(null);
              for (const { id, look } of papers) if (look !== page.look) void change(id, { look: page.look });
            }}
            onClose={closeSheet}
          />
        )}
        <NameSheet
          open={sheet === 'name'}
          title="Name this scan"
          label="Name"
          name={name}
          onSave={(next) => dispatch(scanNamed(next))}
          onClose={closeSheet}
        />
        <Sheet open={sheet === 'folder'} onClose={closeSheet}>
          <ChooseFolder
            count={files}
            previews={pages.slice(0, FAN_SIZE).map((p) => p.flat)}
            folderId={folderId}
            saving={saving}
            onSelect={(id) => {
              setFolderId(id);
              void impactAsync(ImpactFeedbackStyle.Light);
            }}
            onNewFolder={() => setSheet('new-folder')}
            onConfirm={() => void save(folderId)}
          />
        </Sheet>
        <FolderEditor
          open={sheet === 'new-folder'}
          onClose={() => setSheet('folder')}
          onCreated={setFolderId}
        />
      </View>
    </EdgeSwipe>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pages: { position: 'absolute', left: 0, right: 0 },
  place: { alignItems: 'center', justifyContent: 'center' },
  page: {
    backgroundColor: paper,
    borderRadius: radius.paper,
    overflow: 'hidden',
    boxShadow: '0 6px 22px rgba(10, 13, 17, 0.16)',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
  },
  name: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  nameText: { flexShrink: 1 },
  // As wide as the button, so the name stays in the middle.
  balance: { width: 48 },
  below: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  save: { paddingHorizontal: space.xl },
});
