import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';

import { useAppSelector } from '@/store';
import { selectFolderSummaries } from '@/store/selectors';
import { folderColors } from '@/theme';
import { countLabel } from '@/utils/format';

import { FolderMark } from './folder-mark';
import { SheetRow } from './sheet-row';

type Props = {
  selected?: string;
  /** Leaves out one folder, such as the one being deleted. */
  except?: string;
  onSelect: (id: string) => void;
  onNewFolder?: () => void;
};

/** The folders to choose from inside a sheet. Scrolls once they fill half the screen. */
export function FolderList({ selected, except, onSelect, onNewFolder }: Props) {
  const summaries = useAppSelector(selectFolderSummaries);
  const { height } = useWindowDimensions();

  return (
    <ScrollView style={{ maxHeight: height * 0.44 }} contentContainerStyle={styles.list}>
      {summaries
        .filter(({ folder }) => folder.id !== except)
        .map(({ folder, count }) => (
          <SheetRow
            key={folder.id}
            title={folder.name}
            detail={countLabel(count, 'file')}
            leading={<FolderMark color={folder.color} />}
            selected={folder.id === selected}
            selectedColor={folderColors[folder.color].front}
            onPress={() => onSelect(folder.id)}
          />
        ))}
      {onNewFolder && <SheetRow title="New folder" icon="add" onPress={onNewFolder} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ list: { gap: 2 } });
