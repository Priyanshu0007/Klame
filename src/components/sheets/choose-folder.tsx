import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { FolderList } from '@/components/folder-list';
import { PagePreview } from '@/components/page-image';
import { haptics } from '@/haptics';
import { useAppSelector } from '@/store';
import { selectFolder } from '@/store/selectors';
import { space } from '@/theme';
import { countLabel } from '@/utils/format';

/** How many pages fan out above the question. */
export const FAN_SIZE = 3;

type Props = {
  count: number;
  /** The first pages, or null for those without a picture yet. */
  previews: (string | null)[];
  folderId: string;
  saving: boolean;
  onSelect: (id: string) => void;
  onNewFolder: () => void;
  onConfirm: () => void;
};

/** Asks which folder new files go into. Shown inside a sheet. */
export function ChooseFolder(props: Props) {
  const { count, previews, folderId, saving, onSelect, onNewFolder, onConfirm } = props;
  const folder = useAppSelector((state) => selectFolder(state, folderId));
  const fan = Math.min(Math.max(count, previews.length), FAN_SIZE);

  return (
    <>
      <View style={styles.fan} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: fan }, (_, index) => {
          const offset = index - (fan - 1) / 2;
          return (
            <View
              key={index}
              style={[
                styles.fanPage,
                {
                  transform: [
                    { translateX: offset * 40 },
                    { translateY: Math.abs(offset) * 8 },
                    { rotate: `${offset * 9}deg` },
                  ],
                },
              ]}>
              <PagePreview uri={previews[index] ?? null} style={StyleSheet.absoluteFill} />
            </View>
          );
        })}
      </View>
      <AppText variant="folderName" accessibilityRole="header" style={styles.question}>
        {count === 1 ? 'Where does this go?' : `Where do these ${count} go?`}
      </AppText>
      <FolderList
        selected={folderId}
        onSelect={(id) => {
          if (id !== folderId) haptics.tick();
          onSelect(id);
        }}
        onNewFolder={onNewFolder}
      />
      <View style={styles.confirm}>
        <Button
          title={folder ? `Add ${countLabel(count, 'file')} to ${folder.name}` : 'Choose a folder'}
          disabled={!folder}
          loading={saving}
          onPress={onConfirm}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fan: { height: 122, marginTop: space.lg, alignItems: 'center' },
  fanPage: {
    position: 'absolute',
    width: 78,
    height: 101,
    borderRadius: 4,
    boxShadow: '0 3px 10px rgba(22, 27, 34, 0.18)',
  },
  question: { textAlign: 'center', marginBottom: space.md },
  confirm: { marginTop: space.md },
});
