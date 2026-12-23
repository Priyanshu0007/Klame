import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { RoundButton } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { useAddFiles } from '@/components/sheets/add-files';
import { FolderEditor } from '@/components/sheets/folder-editor';
import { useTabBar } from '@/hooks/use-tab-bar';
import { useAppSelector } from '@/store';
import { selectFolderSummaries } from '@/store/selectors';
import { space, useColors } from '@/theme';
import { countLabel } from '@/utils/format';

import { FolderCard, textScale } from './folder-card';

/** How much of each folder shows above the one in front of it. */
const FOLDER_STEP = 117;
const LAST_FOLDER_HEIGHT = 300;

export function Home() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBar = useTabBar();
  const { fontScale } = useWindowDimensions();
  const summaries = useAppSelector(selectFolderSummaries);
  const { addFiles, sheets } = useAddFiles();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [editor, setEditor] = useState<{ open: boolean; id?: string }>({ open: false });
  const [viewport, setViewport] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(0);

  // Folders that slid away come back when this screen does.
  useFocusEffect(useCallback(() => setOpenIndex(null), []));

  const openFolder = (id: string) => {
    setOpenIndex(summaries.findIndex((s) => s.folder.id === id));
    router.navigate({ pathname: '/(home)/folder/[id]', params: { id } });
  };

  const files = summaries.reduce((sum, s) => sum + s.count, 0);
  const step = FOLDER_STEP + (textScale(fontScale) - 1) * 48;
  const lastTop = (summaries.length - 1) * step;
  // The front folder reaches the bottom of the screen, like the front of a drawer.
  const lastHeight = Math.max(LAST_FOLDER_HEIGHT, viewport - headerHeight - lastTop + space.xxl);

  return (
    <View collapsable={false} style={[styles.screen, { backgroundColor: colors.ground }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        onLayout={(event) => setViewport(event.nativeEvent.layout.height)}>
        <View
          style={[styles.header, { paddingTop: insets.top + space.md }]}
          onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}>
          <View style={styles.titles}>
            <AppText variant="screenTitle" accessibilityRole="header" maxFontSizeMultiplier={1.4}>
              Klame
            </AppText>
            <AppText tone="inkSecondary">
              {files === 0
                ? 'No files yet'
                : `${countLabel(files, 'file')} in ${countLabel(summaries.length, 'folder')}`}
            </AppText>
          </View>
          <RoundButton
            icon="newFolder"
            label="New folder"
            variant="panel"
            onPress={() => setEditor({ open: true })}
          />
          <RoundButton icon="add" label="Add files" onPress={addFiles} />
        </View>
        {summaries.length === 0 ? (
          <EmptyState
            title="No folders"
            message="Make one to start filing invoices and papers."
            action={{ title: 'New folder', onPress: () => setEditor({ open: true }) }}
          />
        ) : (
          <View style={{ height: lastTop + lastHeight - space.xxl }}>
            {summaries.map((summary, index) => (
              <FolderCard
                key={summary.folder.id}
                summary={summary}
                index={index}
                top={index * step}
                visible={index === summaries.length - 1 ? lastHeight - space.xxl - tabBar.top : step}
                // All reach the same line, so nothing shows under a folder once those in front leave.
                height={lastTop + lastHeight - index * step}
                away={openIndex !== null && index > openIndex}
                opening={openIndex === index}
                onPress={openFolder}
                onLongPress={(id) => setEditor({ open: true, id })}
              />
            ))}
          </View>
        )}
      </ScrollView>
      {sheets}
      <FolderEditor
        open={editor.open}
        folder={summaries.find((s) => s.folder.id === editor.id)?.folder}
        onClose={() => setEditor((current) => ({ ...current, open: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingBottom: space.xxl,
  },
  titles: { flex: 1 },
});
