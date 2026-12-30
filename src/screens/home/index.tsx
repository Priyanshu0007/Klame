import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedRef, useScrollOffset } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { RoundButton } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { useAddFiles } from '@/components/sheets/add-files';
import { FolderEditor } from '@/components/sheets/folder-editor';
import { StatusBarFade } from '@/components/status-bar-fade';
import { useTabBar } from '@/hooks/use-tab-bar';
import { useAppSelector } from '@/store';
import { selectFolderSummaries } from '@/store/selectors';
import { radius, space, useColors } from '@/theme';
import { countLabel } from '@/utils/format';

import { FolderCard, textScale } from './folder-card';
import { OpeningFolder } from './opening-folder';
import { useArrival } from './use-arrival';
import { useFolderOpening } from './use-folder-opening';

/** How much of each folder shows above the one in front of it. */
const FOLDER_STEP = 117;
const FOLDER_HEIGHT = 200;

export function Home() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const tabBar = useTabBar();
  const { fontScale } = useWindowDimensions();
  const summaries = useAppSelector(selectFolderSummaries);
  const { addFiles, sheets } = useAddFiles();
  const [editor, setEditor] = useState<{ open: boolean; id?: string }>({ open: false });

  const files = summaries.reduce((sum, s) => sum + s.count, 0);
  const textRoom = (textScale(fontScale) - 1) * 48;
  const step = FOLDER_STEP + textRoom;
  const height = FOLDER_HEIGHT + textRoom;
  // The front folder shows down to where its bottom corners start to curve.
  const visible = (index: number) =>
    index === summaries.length - 1 ? height - radius.folder : step;

  const scroll = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useScrollOffset(scroll);
  const opening = useFolderOpening({
    ids: summaries.map((s) => s.folder.id),
    step,
    height,
    visible,
    scrollY,
  });
  const { arrival, header, onListPlaced } = useArrival({ listTop: opening.listTop, step, height });

  return (
    <View testID="home-screen" collapsable={false} style={[styles.screen, { backgroundColor: colors.ground }]}>
      <Animated.ScrollView
        ref={scroll}
        // The folder grows from where its card is, so the card has to be there and stay there.
        pointerEvents={opening.opening || arrival ? 'none' : 'auto'}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: tabBar.listEnd }}>
        <Animated.View style={[styles.header, { paddingTop: insets.top + space.md }, header]}>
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
        </Animated.View>
        {summaries.length === 0 ? (
          <EmptyState
            title="No folders"
            message="Make one to start filing invoices and papers."
            action={{ title: 'New folder', onPress: () => setEditor({ open: true }) }}
          />
        ) : (
          <View
            onLayout={(event) => {
              opening.onListLayout(event);
              onListPlaced();
            }}
            style={{ height: (summaries.length - 1) * step + height }}>
            {summaries.map((summary, index) => (
              <FolderCard
                key={summary.folder.id}
                summary={summary}
                index={index}
                top={index * step}
                height={height}
                visible={visible(index)}
                push={
                  opening.openIndex >= 0 && index > opening.openIndex ? opening.push : undefined
                }
                arrival={arrival}
                isOpen={opening.openIndex === index}
                renderOpen={(detail, detailTop) => (
                  <OpeningFolder
                    summary={summary}
                    detail={detail}
                    detailTop={detailTop}
                    isOpen={opening.openIndex === index}
                    open={opening.open}
                    cardTop={opening.cardTop}
                    frame={opening.frame}
                    place={opening.place}
                    opening={opening.opening && opening.openIndex === index}
                    onHeaderHeight={(measured) =>
                      opening.setHeaderHeight(summary.folder.id, measured)
                    }
                  />
                )}
                onPress={(id) => {
                  // On Android taps get through to the cards while they are still on their way.
                  if (!arrival) opening.openFolder(id);
                }}
                onLongPress={(id) => setEditor({ open: true, id })}
              />
            ))}
          </View>
        )}
      </Animated.ScrollView>
      <StatusBarFade style={opening.statusBarFade} />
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
