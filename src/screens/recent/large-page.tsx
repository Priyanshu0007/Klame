import { StyleSheet, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/app-text';
import { FolderLabel, useOpenDocument } from '@/components/document-row';
import { SharedPageImage } from '@/components/page-image';
import { PressScale } from '@/components/press-scale';
import { haptics } from '@/haptics';
import type { VaultDocument } from '@/store/types';
import { space } from '@/theme';

type Props = { document: VaultDocument; onMove: (document: VaultDocument) => void };

/** A file used today, shown large enough to recognise. Touch and hold to move it. */
export function LargePage({ document, onMove }: Props) {
  const open = useOpenDocument();
  const { width } = useWindowDimensions();
  const pageWidth = (width - space.xl * 2 - space.lg) / 2;

  return (
    <PressScale
      accessibilityLabel={document.name}
      accessibilityHint="Touch and hold to move"
      accessibilityActions={[{ name: 'move', label: 'Move' }]}
      onAccessibilityAction={() => onMove(document)}
      onPress={() => open(document.id)}
      onLongPress={() => {
        haptics.hold();
        onMove(document);
      }}
      style={{ width: pageWidth }}>
      <SharedPageImage document={document} width={pageWidth} />
      <AppText variant="rowName" numberOfLines={2} style={styles.name}>
        {document.name}
      </AppText>
      <FolderLabel folderId={document.folderId} />
    </PressScale>
  );
}

const styles = StyleSheet.create({ name: { marginTop: 10, marginBottom: 2 } });
