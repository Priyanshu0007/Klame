import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { SegmentedControl } from '@/components/segmented-control';
import { haptics } from '@/haptics';
import { useAppSelector } from '@/store';
import { chooseAutoSync, syncNow, turnOffSync, turnOnSync } from '@/sync';
import { cloudName } from '@/sync/cloud';
import { space, touchSize, useColors, type Palette } from '@/theme';

import { Card } from './card';
import { describeSync } from './sync-status';

const isApple = Platform.OS === 'ios';

type When = 'auto' | 'manual';
const whens: { value: When; label: string }[] = [
  { value: 'auto', label: 'Automatic' },
  { value: 'manual', label: 'Manual' },
];

export function SyncCard() {
  const colors = useColors();
  const { on, account, syncedAt } = useAppSelector((state) => state.sync);
  const autoSync = useAppSelector((state) => state.settings.autoSync);
  const status = useAppSelector((state) => state.syncStatus);
  const [signingIn, setSigningIn] = useState(false);
  const { text, action } = describeSync(status, { on, autoSync, syncedAt, cloudName, isApple });
  const title = `Sync with ${cloudName}`;

  const signIn = async () => {
    setSigningIn(true);
    await turnOnSync();
    setSigningIn(false);
  };

  return (
    <Card>
      <View style={styles.line}>
        <AppText variant="rowName" style={styles.title}>
          {title}
        </AppText>
        <Switch
          accessibilityLabel={title}
          value={on || signingIn}
          disabled={signingIn}
          onValueChange={(next) => {
            // The switch that iOS draws does this itself.
            if (!isApple) haptics.tick();
            if (next) void signIn();
            else turnOffSync();
          }}
          trackColor={{ true: isApple ? colors.action : colors.inkSecondary, false: colors.line }}
          thumbColor={thumbColor(on || signingIn, colors)}
          ios_backgroundColor={colors.line}
        />
      </View>
      <View>
        <AppText variant="meta" tone="inkSecondary" accessibilityLiveRegion="polite">
          {text}
        </AppText>
        {on && !isApple && (
          <AppText variant="meta" tone="inkSecondary">
            {account}
          </AppText>
        )}
      </View>
      {on && (
        <SegmentedControl
          label="When to sync"
          options={whens}
          value={autoSync ? 'auto' : 'manual'}
          onChange={(next) => chooseAutoSync(next === 'auto')}
        />
      )}
      {action && (
        <Pressable
          accessibilityRole="button"
          disabled={signingIn}
          onPress={() => void (action.does === 'signIn' ? signIn() : syncNow())}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: colors.ground, opacity: pressed ? 0.7 : 1 },
          ]}>
          <AppText variant="label">{action.label}</AppText>
        </Pressable>
      )}
    </Card>
  );
}

/** Android's knob sticks out over its track, so it has to stand out from the card as well. */
function thumbColor(isOn: boolean, colors: Palette) {
  if (isApple) return isOn ? colors.onAction : '#FFFFFF';
  return isOn ? colors.action : colors.inkSecondary;
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  title: { flex: 1 },
  action: {
    alignSelf: 'flex-start',
    minHeight: touchSize,
    paddingHorizontal: space.xl,
    borderRadius: touchSize / 2,
    justifyContent: 'center',
  },
});
