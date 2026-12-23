import { FlashList } from '@shopify/flash-list';
import { Stack } from 'expo-router';
import { useDeferredValue, useState } from 'react';

import { AppText } from '@/components/app-text';
import { DocumentRow } from '@/components/document-row';
import { EmptyState } from '@/components/empty-state';
import { MoveSheet } from '@/components/sheets/move-sheet';
import { useAppSelector } from '@/store';
import { selectSearch } from '@/store/selectors';
import type { VaultDocument } from '@/store/types';
import { space, useColors } from '@/theme';
import { countLabel } from '@/utils/format';

export function Search() {
  const colors = useColors();
  const [text, setText] = useState('');
  // Typing stays smooth while a long list of results catches up.
  const query = useDeferredValue(text.trim());
  const results = useAppSelector((state) => selectSearch(state, query));
  const [moving, setMoving] = useState<{ document?: VaultDocument; open: boolean }>({ open: false });

  return (
    <>
      <Stack.SearchBar
        placeholder="File or folder name"
        autoCapitalize="none"
        hideWhenScrolling={false}
        onChangeText={(event) => setText(event.nativeEvent.text)}
        onCancelButtonPress={() => setText('')}
      />
      <FlashList
        data={results}
        keyExtractor={(document) => document.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={{ backgroundColor: colors.ground }}
        contentContainerStyle={{ paddingBottom: space.xxxl }}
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
