import { FlashList } from '@shopify/flash-list';
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { RoundButton } from '@/components/button';
import { DocumentRow } from '@/components/document-row';
import { EdgeSwipe } from '@/components/edge-swipe';
import { EdgeToEdgeScroll } from '@/components/edge-to-edge-scroll';
import { EmptyFolder, folderListTop, MonthTitle } from '@/components/folder-list-preview';
import { Icon } from '@/components/icon';
import { PressScale } from '@/components/press-scale';
import { useSharedTag } from '@/components/shared-screen';
import { useAddFiles } from '@/components/sheets/add-files';
import { FolderEditor } from '@/components/sheets/folder-editor';
import { MoveSheet } from '@/components/sheets/move-sheet';
import { sortLabels, SortSheet } from '@/components/sheets/sort-sheet';
import { useLanding } from '@/hooks/use-landing';
import { useLeaveWhenGone } from '@/hooks/use-leave-when-gone';
import { useTabBar } from '@/hooks/use-tab-bar';
import { useAppDispatch, useAppSelector } from '@/store';
import { selectFolder, selectFolderSort, selectMonthGroups } from '@/store/selectors';
import type { Folder, VaultDocument } from '@/store/types';
import { folderSortSet } from '@/store/vault-slice';
import {
  crossfadeTransition,
  folderColors,
  folderInk,
  motion,
  pageTransition,
  radius,
  space,
  type,
  useColors,
} from '@/theme';
import { countLabel } from '@/utils/format';
import { groupItems } from '@/utils/group-items';

export function FolderScreen({ id }: { id: string }) {
  const saved = useAppSelector((state) => selectFolder(state, id));
  // Keeps drawing a folder that was just deleted while the screen leaves.
  const [folder, setFolder] = useState(saved);
  if (saved && saved !== folder) setFolder(saved);
  useLeaveWhenGone(!saved);
  return folder ? <FolderContents folder={folder} /> : null;
}

/** The moving folder covers these controls until it lands. */
const appear = FadeIn.delay(motion.page).duration(motion.settle);

type OpenSheet = 'sort' | 'edit' | 'move' | null;

function FolderContents({ folder }: { folder: Folder }) {
  const { id } = folder;
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const dispatch = useAppDispatch();
  const groups = useAppSelector((state) => selectMonthGroups(state, id));
  const sort = useAppSelector((state) => selectFolderSort(state, id));
  const { addFiles, importing, sheets } = useAddFiles({ into: id });
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [moving, setMoving] = useState<VaultDocument>();
  const frontTag = useSharedTag('folder-front', id);
  const nameTag = useSharedTag('folder-name', id);
  const panelTag = useSharedTag('folder-panel', id);
  const detailTag = useSharedTag('folder-detail', id);
  const tabBar = useTabBar();
  const { moving: inFlight, leave } = useLanding();
  const bottom = inFlight ? tabBar.top : 0;
  const goBack = () => leave(() => router.back());

  const count = groups.reduce((sum, group) => sum + group.data.length, 0);
  const close = () => setSheet(null);

  return (
    <EdgeSwipe onBack={goBack}>
      <View style={styles.screen}>
        {/* The header keeps its light folder colour in dark mode. */}
        {focused && <StatusBar style="dark" />}
        <Animated.View
          sharedTransitionTag={frontTag}
          sharedTransitionStyle={pageTransition}
          style={[
            StyleSheet.absoluteFill,
            { bottom, backgroundColor: folderColors[folder.color].front },
          ]}
        />
        <View style={[styles.behindBar, { height: bottom, backgroundColor: colors.panel }]} />

        <Animated.View
          entering={appear}
          style={[styles.bar, { paddingTop: insets.top + space.sm }]}>
          <RoundButton icon="back" label="Back" variant="glass" onPress={goBack} />
          <View style={styles.spacer} />
          <RoundButton
            icon="edit"
            label="Edit folder"
            variant="glass"
            onPress={() => setSheet('edit')}
          />
          <RoundButton icon="add" label="Add files" variant="glass" onPress={addFiles} />
        </Animated.View>

        <View style={styles.header}>
          <Animated.Text
            sharedTransitionTag={nameTag}
            sharedTransitionStyle={pageTransition}
            accessibilityRole="header"
            numberOfLines={2}
            maxFontSizeMultiplier={1.4}
            style={[styles.name, { maxWidth: width - space.xl * 2 }]}>
            {folder.name}
          </Animated.Text>
          <View style={styles.summary}>
            <Animated.View
              sharedTransitionTag={detailTag}
              sharedTransitionStyle={crossfadeTransition}
              style={styles.count}>
              <AppText variant="meta" tone="onFolder">
                {importing ? 'Adding files…' : countLabel(count, 'file')}
              </AppText>
              {importing && <ActivityIndicator size="small" color={folderInk} />}
            </Animated.View>
            {count > 1 && (
              <Animated.View entering={appear}>
                <PressScale
                  accessibilityLabel={`Sorted by ${sortLabels[sort].full}. Change`}
                  hitSlop={space.sm}
                  onPress={() => setSheet('sort')}
                  style={styles.sort}>
                  <Icon name="sort" color={folderInk} size={16} />
                  <AppText variant="label" tone="onFolder" maxFontSizeMultiplier={1.4}>
                    {sortLabels[sort].short}
                  </AppText>
                </PressScale>
              </Animated.View>
            )}
          </View>
        </View>

        <Animated.View
          sharedTransitionTag={panelTag}
          sharedTransitionStyle={pageTransition}
          style={[styles.panel, { marginBottom: bottom, backgroundColor: colors.panel }]}>
          <FlashList
            data={groupItems(groups)}
            keyExtractor={(item) => item.key}
            getItemType={(item) => item.type}
            renderItem={({ item }) =>
              item.type === 'title' ? (
                <MonthTitle title={item.title} />
              ) : item.type === 'row' ? (
                <DocumentRow
                  document={item.document}
                  background={colors.panel}
                  onMove={(document) => {
                    setMoving(document);
                    setSheet('move');
                  }}
                />
              ) : null
            }
            contentContainerStyle={{ paddingTop: folderListTop, paddingBottom: tabBar.listEnd }}
            contentInsetAdjustmentBehavior="never"
            renderScrollComponent={Platform.OS === 'ios' ? EdgeToEdgeScroll : undefined}
            ListEmptyComponent={
              importing ? null : <EmptyFolder onAdd={addFiles} />
            }
          />
        </Animated.View>

        {sheets}
        <SortSheet
          open={sheet === 'sort'}
          value={sort}
          onChange={(next) => dispatch(folderSortSet({ id, sort: next }))}
          onClose={close}
        />
        <MoveSheet open={sheet === 'move'} document={moving} onClose={close} />
        <FolderEditor
          open={sheet === 'edit'}
          folder={folder}
          onClose={close}
          onDeleted={goBack}
        />
      </View>
    </EdgeSwipe>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  behindBar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bar: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg },
  spacer: { flex: 1 },
  header: { paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.lg },
  name: { ...type.folderName, color: folderInk, alignSelf: 'flex-start' },
  summary: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  count: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  sort: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radius.round,
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
  },
  panel: {
    flex: 1,
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
});
