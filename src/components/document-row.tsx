import { useRouter, type Href } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { rowSummaryOf } from '@/details/show';
import { fileUri } from '@/files/vault-files';
import { haptics } from '@/haptics';
import { useToday } from '@/hooks/use-today';
import { store, useAppDispatch, useAppSelector } from '@/store';
import { selectFolder } from '@/store/selectors';
import type { VaultDocument } from '@/store/types';
import { documentRemoved } from '@/store/vault-slice';
import { edgeWidth, rowPageWidth, space, useColors } from '@/theme';
import { formatDate, formatSize } from '@/utils/format';

import { AppText } from './app-text';
import { FolderMark } from './folder-mark';
import { Icon, type IconName } from './icon';
import { PagePreview, rowPageHeight, SharedPageImage } from './page-image';
import { useTab } from './shared-screen';

type Props = {
  document: VaultDocument;
  /** Shows which folder the file is in, on screens that mix folders. */
  showFolder?: boolean;
  /** Colour of the list behind the row. The row covers its swipe actions with it. */
  background: string;
  onMove: (document: VaultDocument) => void;
};

/** Leaves the edge of the screen to the swipe that goes back, which a row would otherwise catch. */
const offTheEdge = { left: -edgeWidth };

/** A file in a list. Swiping left offers Move and Delete. */
export function DocumentRow({ document, showFolder, background, onMove }: Props) {
  const colors = useColors();
  const open = useOpenDocument();
  const dispatch = useAppDispatch();
  const swipeable = useRef<SwipeableMethods>(null);

  const move = () => {
    swipeable.current?.close();
    onMove(document);
  };
  const remove = () =>
    confirmDelete(document, () => dispatch(documentRemoved(document.id)), () =>
      swipeable.current?.close()
    );

  return (
    <ReanimatedSwipeable
      ref={swipeable}
      hitSlop={offTheEdge}
      friction={1.6}
      rightThreshold={56}
      overshootRight={false}
      renderRightActions={(progress) => (
        <SwipeActions progress={progress}>
          <SwipeAction icon="move" label="Move" color={colors.ink} fill={colors.line} onPress={move} />
          <SwipeAction
            icon="delete"
            label="Delete"
            color={colors.panel}
            fill={colors.danger}
            onPress={remove}
          />
        </SwipeActions>
      )}>
      <Pressable
        accessibilityRole="button"
        accessibilityActions={[
          { name: 'move', label: 'Move' },
          { name: 'delete', label: 'Delete' },
        ]}
        onAccessibilityAction={({ nativeEvent }) =>
          nativeEvent.actionName === 'move' ? move() : remove()
        }
        onPress={() => open(document.id)}
        style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.line : background }]}>
        <SharedPageImage document={document} width={rowPageWidth} />
        <RowText document={document} showFolder={showFolder} />
      </Pressable>
    </ReanimatedSwipeable>
  );
}

/** Looks like a `DocumentRow`, for the moment a folder's list moves on or off the screen. */
export function DocumentRowPreview({ document }: { document: VaultDocument }) {
  return (
    <View style={styles.row}>
      <PagePreview
        uri={document.page && fileUri(document.page)}
        style={{ width: rowPageWidth, height: rowPageHeight(document) }}
      />
      <RowText document={document} />
    </View>
  );
}

function RowText({ document, showFolder }: Pick<Props, 'document' | 'showFolder'>) {
  const today = useToday();
  const summary = document.details && rowSummaryOf(document.details, today);
  return (
    <View style={styles.text}>
      <AppText variant="rowName" numberOfLines={2}>
        {document.name}
      </AppText>
      {showFolder ? (
        <FolderLabel folderId={document.folderId} />
      ) : (
        <AppText variant="meta" tone="inkSecondary">
          {formatDate(document.addedAt)}, {formatSize(document.size)}
        </AppText>
      )}
      {summary && <AppText variant="meta">{summary}</AppText>}
    </View>
  );
}

export function FolderLabel({ folderId }: { folderId: string }) {
  const folder = useAppSelector((state) => selectFolder(state, folderId));
  if (!folder) return null;
  return (
    <View style={styles.folder}>
      <FolderMark color={folder.color} size={15} />
      <AppText variant="meta" tone="inkSecondary" numberOfLines={1} style={styles.folderName}>
        {folder.name}
      </AppText>
    </View>
  );
}

/** Opens a document on top of the current tab, so its page can grow out of the list. */
export function useOpenDocument() {
  const tab = useTab();
  const router = useRouter();
  return (id: string) => router.navigate(`/${tab}/document/${id}` as Href);
}

export function confirmDelete(document: VaultDocument, onDelete: () => void, onCancel?: () => void) {
  Alert.alert(
    `Delete “${document.name}”?`,
    store.getState().sync.on
      ? 'It is deleted on your other phones too. This cannot be undone.'
      : 'There is no other copy in Klame. This cannot be undone.',
    [
      { text: 'Cancel', style: 'cancel', onPress: onCancel },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          haptics.removed();
          onDelete();
        },
      },
    ],
    { cancelable: true, onDismiss: onCancel }
  );
}

type SwipeActionsProps = { progress: SharedValue<number>; children: ReactNode };

function SwipeActions({ progress, children }: SwipeActionsProps) {
  // Otherwise Android shows them through the rows while the list fades in.
  const shown = useAnimatedStyle(() => ({ opacity: progress.get() > 0 ? 1 : 0 }));
  return (
    // Screen readers get the same two actions on the row itself.
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.actions, shown]}>
      {children}
    </Animated.View>
  );
}

type SwipeActionProps = {
  icon: IconName;
  label: string;
  color: string;
  fill: string;
  onPress: () => void;
};

function SwipeAction({ icon, label, color, fill, onPress }: SwipeActionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.action, { backgroundColor: fill }]}>
      <Icon name={icon} color={color} />
      <AppText variant="meta" style={{ color }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.xl,
    paddingVertical: 10,
  },
  text: { flex: 1, gap: 2 },
  folder: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  folderName: { flexShrink: 1 },
  actions: { flexDirection: 'row' },
  action: { width: 84, alignItems: 'center', justifyContent: 'center', gap: space.xs },
});
