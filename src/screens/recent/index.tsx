import { FlashList } from '@shopify/flash-list';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { DocumentRow } from '@/components/document-row';
import { EmptyState } from '@/components/empty-state';
import { MoveSheet } from '@/components/sheets/move-sheet';
import { StatusBarFade } from '@/components/status-bar-fade';
import { useTabBar } from '@/hooks/use-tab-bar';
import { useAppSelector } from '@/store';
import { selectRecentGroups } from '@/store/selectors';
import type { VaultDocument } from '@/store/types';
import { space, useColors } from '@/theme';
import { groupItems } from '@/utils/group-items';

import { LargePage } from './large-page';

export function Recent() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const tabBar = useTabBar();
  const [now, setNow] = useState(Date.now);
  const groups = useAppSelector((state) => selectRecentGroups(state, now));
  const [moving, setMoving] = useState<{ document?: VaultDocument; open: boolean }>({ open: false });

  // Yesterday's files must not stay under Today when the app is reopened the next morning.
  useFocusEffect(useCallback(() => setNow(Date.now()), []));

  const move = (document: VaultDocument) => setMoving({ document, open: true });

  return (
    <View collapsable={false} style={[styles.screen, { backgroundColor: colors.ground }]}>
      <FlashList
        data={groupItems(groups, 'Today')}
        keyExtractor={(item) => item.key}
        getItemType={(item) => item.type}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingTop: insets.top + space.md, paddingBottom: tabBar.listEnd }}
        ListHeaderComponent={
          <AppText
            variant="screenTitle"
            accessibilityRole="header"
            maxFontSizeMultiplier={1.4}
            style={styles.title}>
            Recent
          </AppText>
        }
        ListEmptyComponent={
          <EmptyState title="Nothing recent" message="Files you open or add show up here." />
        }
        renderItem={({ item }) => {
          switch (item.type) {
            case 'title':
              return (
                <AppText variant="label" tone="inkSecondary" style={styles.group}>
                  {item.title}
                </AppText>
              );
            case 'pair':
              return (
                <View style={styles.pair}>
                  {item.documents.map((document) => (
                    <LargePage key={document.id} document={document} onMove={move} />
                  ))}
                </View>
              );
            case 'row':
              return <DocumentRow document={item.document} background={colors.ground} showFolder onMove={move} />;
          }
        }}
      />
      <StatusBarFade />
      <MoveSheet
        open={moving.open}
        document={moving.document}
        onClose={() => setMoving((current) => ({ ...current, open: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  title: { paddingHorizontal: space.xl },
  group: { paddingHorizontal: space.xl, paddingTop: space.xxl, paddingBottom: space.sm },
  pair: {
    flexDirection: 'row',
    gap: space.lg,
    paddingHorizontal: space.xl,
    paddingBottom: space.lg,
  },
});
