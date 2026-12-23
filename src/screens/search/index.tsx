import { FlashList } from '@shopify/flash-list';
import { useDeferredValue, useState } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { DocumentRow } from '@/components/document-row';
import { EmptyState } from '@/components/empty-state';
import { MoveSheet } from '@/components/sheets/move-sheet';
import { useAppSelector } from '@/store';
import { selectSearch } from '@/store/selectors';
import type { VaultDocument } from '@/store/types';
import { space, useColors } from '@/theme';
import { countLabel } from '@/utils/format';

import { SearchBar } from './search-bar';

export function Search() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  // Typing stays smooth while a long list of results catches up.
  const query = useDeferredValue(text.trim());
  const results = useAppSelector((state) => selectSearch(state, query));
  const [moving, setMoving] = useState<{ document?: VaultDocument; open: boolean }>({ open: false });

  return (
    <>
      <SearchBar value={text} onChangeText={setText} />
      <FlashList
        data={results}
        keyExtractor={(document) => document.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={{ backgroundColor: colors.ground }}
        contentContainerStyle={{
          // iOS already keeps the list clear of the tab bar.
          paddingBottom: Platform.OS === 'android' ? insets.bottom + 72 : space.xxxl,
        }}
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
            <EmptyState title="Find any file" message="Search by its name or its folder." />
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
      <MoveSheet
        open={moving.open}
        document={moving.document}
        onClose={() => setMoving((current) => ({ ...current, open: false }))}
      />
    </>
  );
}
