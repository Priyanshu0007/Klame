import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { Stack, useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { DocumentRow } from '@/components/document-row';
import { EdgeSwipe } from '@/components/edge-swipe';
import { EdgeToEdgeScroll } from '@/components/edge-to-edge-scroll';
import { FolderHeader } from '@/components/folder-header';
import { EmptyFolder, folderListTop, MonthTitle } from '@/components/folder-list-preview';
import { useAddFiles } from '@/components/sheets/add-files';
import { FolderEditor } from '@/components/sheets/folder-editor';
import { MoveSheet } from '@/components/sheets/move-sheet';
import { SortSheet } from '@/components/sheets/sort-sheet';
import { useLeaveWhenGone } from '@/hooks/use-leave-when-gone';
import { useTabBar } from '@/hooks/use-tab-bar';
import { useAppDispatch, useAppSelector } from '@/store';
import { selectFolder, selectFolderSort, selectMonthGroups } from '@/store/selectors';
import type { Folder, VaultDocument } from '@/store/types';
import { folderSortSet } from '@/store/vault-slice';
import { folderColors, radius, useColors } from '@/theme';
import { deleteOnceShut, folderClosed, folderReady, type ListPlace } from '@/utils/open-folder';
import { groupItems } from '@/utils/group-items';

export function FolderScreen({ id }: { id: string }) {
  const saved = useAppSelector((state) => selectFolder(state, id));
  // Keeps drawing a folder that was just deleted while the screen leaves.
  const [folder, setFolder] = useState(saved);
  if (saved && saved !== folder) setFolder(saved);
  useLeaveWhenGone(!saved);
  if (!folder) return null;
  return (
    <>
      {/* Another phone deleted it, or Home did not open it. It has no card to close into. */}
      {!saved && <Stack.Screen options={{ animation: 'fade' }} />}
      <FolderContents folder={folder} />
    </>
  );
}

type ListItem = ReturnType<typeof groupItems>[number];

function listPlace(list: FlashListRef<ListItem> | null): ListPlace | undefined {
  const index = list?.getFirstVisibleIndex() ?? -1;
  const item = index < 0 ? undefined : list?.getLayout(index);
  if (!list || !item) return undefined;
  return {
    index,
    top: list.getFirstItemOffset() + item.y - list.getAbsoluteLastScrollOffset(),
  };
}

type OpenSheet = 'sort' | 'edit' | 'move' | null;

function FolderContents({ folder }: { folder: Folder }) {
  const { id } = folder;
  const colors = useColors();
  const router = useRouter();
  const focused = useIsFocused();
  const dispatch = useAppDispatch();
  const groups = useAppSelector((state) => selectMonthGroups(state, id));
  const sort = useAppSelector((state) => selectFolderSort(state, id));
  const { addFiles, importing, sheets } = useAddFiles({ into: id });
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [moving, setMoving] = useState<VaultDocument>();
  const list = useRef<FlashListRef<ListItem>>(null);
  const tabBar = useTabBar();
  const goBack = () => router.back();

  // However this screen is left, the folder closes with the files that were showing. A layout
  // effect is cleaned up while the list is still there to ask.
  useLayoutEffect(() => () => folderClosed(id, listPlace(list.current)), [id]);

  // An empty list never reports that it has loaded.
  const empty = groups.length === 0;
  useEffect(() => {
    if (empty) folderReady(id);
  }, [empty, id]);

  const count = groups.reduce((sum, group) => sum + group.data.length, 0);
  const close = () => setSheet(null);

  return (
    <EdgeSwipe onBack={goBack}>
      <View testID="folder-screen" style={[styles.screen, { backgroundColor: folderColors[folder.color].front }]}>
        {/* The header keeps its light folder colour in dark mode. */}
        {focused && <StatusBar style="dark" />}
        <FolderHeader
          name={folder.name}
          count={count}
          sort={sort}
          importing={importing}
          onBack={goBack}
          onEdit={() => setSheet('edit')}
          onAdd={addFiles}
          onSort={() => setSheet('sort')}
        />

        <View style={[styles.panel, { backgroundColor: colors.panel }]}>
          <FlashList
            ref={list}
            onLoad={() => folderReady(id)}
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
        </View>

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
          onDelete={(remove) => {
            if (deleteOnceShut(id, remove)) {
              goBack();
              return;
            }
            remove();
            // One frame later, when the screen knows to fade.
            requestAnimationFrame(goBack);
          }}
        />
      </View>
    </EdgeSwipe>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  panel: {
    flex: 1,
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
});
