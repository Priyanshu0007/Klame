import { Image } from 'expo-image';
import { StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { fileUri } from '@/files/vault-files';
import type { VaultDocument } from '@/store/types';
import { pageTransition, paper, radius, rowPageWidth } from '@/theme';

import { useSharedTag } from './shared-screen';

// Every image here uses `cachePolicy="memory"`: the files are already on the phone, and a disk cache
// would keep copies of papers after they are deleted.

/** Shown for files whose first page cannot be drawn, such as locked PDFs. */
const plainPage = require('@/assets/images/plain-page.png');

const AnimatedImage = Animated.createAnimatedComponent(Image);

/** Taller pages, such as long receipts, are cropped from the bottom in small previews. */
const TALLEST_RATIO = 0.75;

const pageHeight = (width: number, ratio: number) => width / Math.max(ratio, TALLEST_RATIO);

export const rowPageHeight = (document: Pick<VaultDocument, 'pageRatio'>) =>
  pageHeight(rowPageWidth, document.pageRatio);

type Props = {
  document: Pick<VaultDocument, 'id' | 'page' | 'pageRatio'>;
  width: number;
  /** The full page: never cropped, with a larger corner. */
  full?: boolean;
};

/** A document's first page. Both ends of the page transition render this same component. */
export function SharedPageImage({ document, width, full }: Props) {
  return (
    <AnimatedImage
      cachePolicy="memory"
      sharedTransitionTag={useSharedTag('doc-page', document.id)}
      sharedTransitionStyle={pageTransition}
      source={document.page ? { uri: fileUri(document.page) } : plainPage}
      contentFit="cover"
      contentPosition="top"
      recyclingKey={document.id}
      style={[
        styles.page,
        {
          width,
          height: full ? width / document.pageRatio : pageHeight(width, document.pageRatio),
          borderRadius: full ? radius.paper : radius.paperRow,
        },
      ]}
    />
  );
}

type PreviewProps = { uri: string | null; style?: StyleProp<ViewStyle & ImageStyle> };

/** A page that stays where it is, such as the ones peeking out of a folder. */
export function PagePreview({ uri, style }: PreviewProps) {
  return (
    <View style={[styles.preview, style]}>
      <Image
        cachePolicy="memory"
        source={uri ? { uri } : plainPage}
        contentFit="cover"
        contentPosition="top"
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    backgroundColor: paper,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(22, 27, 34, 0.18)',
    overflow: 'hidden',
  },
  preview: {
    backgroundColor: paper,
    borderRadius: radius.paperRow,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(22, 27, 34, 0.18)',
    overflow: 'hidden',
  },
});
