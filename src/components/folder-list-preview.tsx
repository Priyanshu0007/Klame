import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useAppSelector } from '@/store';
import { selectMonthGroups } from '@/store/selectors';
import { space } from '@/theme';
import type { ListPlace } from '@/utils/open-folder';
import { groupItems } from '@/utils/group-items';

import { AppText } from './app-text';
import { DocumentRowPreview } from './document-row';
import { EmptyState } from './empty-state';

/** Enough to fill the tallest phone. */
const PREVIEW_ITEMS = 11;

export const folderListTop = space.sm;

const listStart: ListPlace = { index: 0, top: folderListTop };

export function MonthTitle({ title }: { title: string }) {
  return (
    <AppText variant="label" tone="inkSecondary" style={styles.month}>
      {title}
    </AppText>
  );
}

export function EmptyFolder({ onAdd }: { onAdd?: () => void }) {
  return (
    <EmptyState
      title="No files here yet"
      message="Scan a paper, or add a PDF or a photo."
      action={{ title: 'Add files', onPress: () => onAdd?.() }}
    />
  );
}

type PreviewProps = {
  id: string;
  /** How far the list was scrolled when its folder closed. */
  place?: ListPlace;
};

/**
 * A folder's list, as it looks when the folder is open. The folder card carries it while it opens
 * and closes, so the list comes out of the folder already filled in.
 */
export function FolderListPreview({ id, place = listStart }: PreviewProps) {
  const { width } = useWindowDimensions();
  const groups = useAppSelector((state) => selectMonthGroups(state, id));
  const items = groupItems(groups).slice(place.index, place.index + PREVIEW_ITEMS);
  return (
    <View pointerEvents="none" style={[styles.preview, { width, top: place.top }]}>
      {items.length === 0 && <EmptyFolder />}
      {items.map((item) =>
        item.type === 'title' ? (
          <MonthTitle key={item.key} title={item.title} />
        ) : item.type === 'row' ? (
          <DocumentRowPreview key={item.key} document={item.document} />
        ) : null
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { position: 'absolute', left: 0 },
  month: { paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.xs },
});
