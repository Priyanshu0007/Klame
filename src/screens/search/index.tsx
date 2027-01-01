import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { DocumentRow } from '@/components/document-row';
import { EmptyState } from '@/components/empty-state';
import { MoveSheet } from '@/components/sheets/move-sheet';
import { StatusBarFade } from '@/components/status-bar-fade';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import { useTabBar } from '@/hooks/use-tab-bar';
import { useAppSelector } from '@/store';
import { selectSearch } from '@/store/selectors';
import type { VaultDocument } from '@/store/types';
import { space, useColors } from '@/theme';
import { countLabel } from '@/utils/format';

import { SearchBar } from './search-bar';

export function Search() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const tabBar = useTabBar();
  const keyboardHeight = useKeyboardHeight();
  const list = useRef<FlashListRef<VaultDocument>>(null);
  const [text, setText] = useState('');
  // Typing stays smooth while a long list of results catches up.
  const query = useDeferredValue(text.trim());
  const results = useAppSelector((state) => selectSearch(state, query));
  const [moving, setMoving] = useState<{ document?: VaultDocument; open: boolean }>({ open: false });

  // New words show their results from the first one, however far the last ones were scrolled.
  useEffect(() => {
    // On iOS the top is not at 0, because the system adds its own space there.
    if (Platform.OS === 'android') list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [query]);

  return (
    <>
      <SearchBar value={text} onChangeText={setText} />
      <FlashList
        ref={list}
        data={results}
        keyExtractor={(document) => document.id}
        contentInsetAdjustmentBehavior="automatic"
        // This would hold on to the row that was at the top for the last words.
        maintainVisibleContentPosition={{ disabled: Platform.OS === 'android' }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={{ backgroundColor: colors.ground }}
        contentContainerStyle={
          Platform.OS === 'android'
            ? {
                paddingTop: insets.top + space.md,
                // The search bar takes the tab bar's place, and rides on the keyboard.
                paddingBottom: tabBar.listEnd + keyboardHeight,
              }
            : // iOS already keeps the list clear of its bars and the keyboard.
              { paddingBottom: space.xxxl }
        }
        ListHeaderComponent={
          results.length > 0 ? (
            <AppText
              variant="label"
              tone="inkSecondary"
              style={{ paddingHorizontal: space.xl, paddingVertical: space.sm }}>
              {countLabel(results.length, 'file')}
            </AppText>
          ) : null
        }
        ListEmptyComponent={
          query ? (
            <EmptyState title={`Nothing matches “${query}”`} message="Try fewer words." />
          ) : (
            <EmptyState title="Find any file" message="Search by its name, its folder or its shop." />
          )
        }
        renderItem={({ item }) => (
          <DocumentRow
            document={item}
            background={colors.ground}
            showFolder
            onMove={(document) => setMoving({ document, open: true })}
          />
        )}
      />
      {/* iOS has its own bar up there for the search. */}
      {Platform.OS === 'android' && <StatusBarFade />}
      <MoveSheet
        open={moving.open}
        document={moving.document}
        onClose={() => setMoving((current) => ({ ...current, open: false }))}
      />
    </>
  );
}
