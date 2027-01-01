import { useRouter, type Href } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { cardOf } from '@/details/card';
import { dayOf } from '@/details/days';
import { useFullScreen } from '@/hooks/use-full-screen';
import { useAppDispatch, useAppSelector } from '@/store';
import { cardClosed } from '@/store/reading-slice';
import { selectDocuments } from '@/store/selectors';
import { space } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';
import { PressScale } from './press-scale';
import { Toast, ToastPlace, toastInk, useToastTime } from './toast';

const SHOWN = 8000;

/** Says what was read from the papers that were just added, for a few seconds, above the tab bar. */
export function ReadingCard() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const reading = useAppSelector((state) => state.reading);
  const documents = useAppSelector(selectDocuments);
  // It has the same place, and cannot wait.
  const isUndoOffered = useAppSelector((state) => state.undo.folder !== null);
  const isHidden = useFullScreen() || isUndoOffered;

  const card = cardOf(reading, documents, dayOf(Date.now()));
  const isShown = card !== null && !isHidden;
  const result = isShown && !card.isReading ? [card.title, card.note].filter(Boolean).join(', ') : null;

  useToastTime(result, result, SHOWN, cardClosed);

  const open = () => {
    if (!card) return;
    dispatch(cardClosed());
    router.navigate((card.paper ? `/(home)/document/${card.paper}?details=1` : '/recent') as Href);
  };

  return (
    <ToastPlace>
      {isShown && (
        <Toast>
          <PressScale
            accessibilityLabel={result ?? card.title}
            accessibilityState={{ busy: card.isReading, disabled: card.isReading }}
            onPress={card.isReading ? undefined : open}
            style={styles.card}>
            <View style={styles.icon}>
              {card.isReading ? (
                <ActivityIndicator color={toastInk.title} />
              ) : (
                <Icon name="details" color={toastInk.title} />
              )}
            </View>
            <View style={styles.text}>
              <AppText
                variant="label"
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
                style={{ color: toastInk.title }}>
                {card.title}
              </AppText>
              {card.note && (
                <AppText
                  variant="meta"
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.4}
                  style={{ color: toastInk.note }}>
                  {card.note}
                </AppText>
              )}
            </View>
            {!card.isReading && <Icon name="forward" color={toastInk.note} size={14} />}
          </PressScale>
        </Toast>
      )}
    </ToastPlace>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    paddingHorizontal: space.lg,
  },
  icon: { width: 32, alignItems: 'center' },
  text: { flex: 1 },
});
