import { useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { FolderMark } from '@/components/folder-mark';
import { sortLabels, SortSheet } from '@/components/sheets/sort-sheet';
import { clearCopies } from '@/files/vault-files';
import { useAppDispatch, useAppSelector } from '@/store';
import { selectDocuments, selectStorageUsed } from '@/store/selectors';
import { defaultSortSet, themeSet } from '@/store/settings-slice';
import type { ThemeChoice } from '@/store/types';
import { vaultCleared } from '@/store/vault-slice';
import { folderColors, space, useColors } from '@/theme';
import { countLabel, formatSize } from '@/utils/format';

import { SegmentedControl } from './segmented-control';

const themes: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function Settings() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const { theme, defaultSort } = useAppSelector((state) => state.settings);
  const [sorting, setSorting] = useState(false);

  return (
    <View style={[styles.screen, { backgroundColor: colors.ground }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 72 },
        ]}>
        <AppText
          variant="screenTitle"
          accessibilityRole="header"
          maxFontSizeMultiplier={1.4}
          style={styles.title}>
          Settings
        </AppText>
        <StorageCard />
        <Card>
          <AppText variant="rowName">Appearance</AppText>
          <SegmentedControl
            label="Appearance"
            options={themes}
            value={theme}
            onChange={(next) => dispatch(themeSet(next))}
          />
        </Card>
        <Pressable accessibilityRole="button" onPress={() => setSorting(true)}>
          <Card>
            <View style={styles.line}>
              <AppText variant="rowName">Default sort</AppText>
              <AppText tone="inkSecondary">{sortLabels[defaultSort].full}</AppText>
            </View>
          </Card>
        </Pressable>
        <ClearCard />
      </ScrollView>
      <SortSheet
        open={sorting}
        value={defaultSort}
        onChange={(sort) => dispatch(defaultSortSet(sort))}
        onClose={() => setSorting(false)}
      />
    </View>
  );
}

function Card({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <View style={[styles.card, { backgroundColor: colors.panel }]}>{children}</View>;
}

function StorageCard() {
  const colors = useColors();
  const { total, folders } = useAppSelector(selectStorageUsed);
  return (
    <Card>
      <View>
        <AppText variant="folderName">{formatSize(total)}</AppText>
        <AppText variant="meta" tone="inkSecondary">
          Stored only on this phone
        </AppText>
      </View>
      <View
        style={[styles.bar, folders.length === 0 && { backgroundColor: colors.ground }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {folders.map(({ folder, size }) => (
          <View
            key={folder.id}
            style={[
              styles.share,
              { flexGrow: size, backgroundColor: folderColors[folder.color].front },
            ]}
          />
        ))}
      </View>
      {folders.map(({ folder, size }) => (
        <View key={folder.id} style={styles.line}>
          <View style={styles.folder}>
            <FolderMark color={folder.color} size={17} />
            <AppText numberOfLines={1} style={styles.folderName}>
              {folder.name}
            </AppText>
          </View>
          <AppText variant="meta" tone="inkSecondary">
            {formatSize(size)}
          </AppText>
        </View>
      ))}
    </Card>
  );
}

function ClearCard() {
  const dispatch = useAppDispatch();
  const count = useAppSelector((state) => selectDocuments(state).length);

  const confirm = () =>
    Alert.alert(
      'Delete everything?',
      `${count === 0 ? 'Your folders' : `${countLabel(count, 'file')} and your folders`} will be deleted from this phone. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: () => {
            dispatch(vaultCleared());
            clearCopies();
          },
        },
      ]
    );

  return (
    <Pressable accessibilityRole="button" onPress={confirm}>
      <Card>
        <AppText variant="rowName" tone="danger">
          Delete everything
        </AppText>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.md, gap: space.md },
  title: { paddingHorizontal: space.sm, paddingBottom: space.sm },
  card: { borderRadius: 26, borderCurve: 'continuous', padding: space.xl, gap: space.md },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  bar: { height: 34, flexDirection: 'row', gap: 3, borderRadius: 7, marginVertical: space.xs },
  share: { flexBasis: 6, borderRadius: 7 },
  folder: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  folderName: { flexShrink: 1 },
});
