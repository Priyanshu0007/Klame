import { useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button, RoundButton } from '@/components/button';
import { PressScale } from '@/components/press-scale';
import { Sheet } from '@/components/sheet';
import { SheetRow } from '@/components/sheet-row';
import { readPaper } from '@/details';
import { endOf, valueText } from '@/details/show';
import { kinds, type LineKey, type PaperDetails, type PaperKind } from '@/details/types';
import { haptics } from '@/haptics';
import { useRemindersOff } from '@/reminders';
import { useAppDispatch, useAppSelector } from '@/store';
import type { VaultDocument } from '@/store/types';
import { kindChosen, lineConfirmed, lineEdited } from '@/store/vault-slice';
import { radius, space, touchSize, useColors } from '@/theme';

import { EditLine } from './edit-line';
import { PART_HEADER, Scrolling } from './scrolling';

const none: PaperDetails = { kind: 'other', lines: {} };
const kindNames = Object.keys(kinds) as PaperKind[];

type Props = { document: VaultDocument; open: boolean; onClose: () => void };

/** Everything a paper says, to check and correct. */
export function DetailsSheet({ document, open, onClose }: Props) {
  return (
    <Sheet open={open} onClose={onClose}>
      <Details document={document} />
    </Sheet>
  );
}

/** Mounted only while the sheet is open, so it always starts with the list. */
function Details({ document }: { document: VaultDocument }) {
  const { id, details = none } = document;
  const dispatch = useAppDispatch();
  const [shown, setShown] = useState<LineKey | 'kind' | null>(null);
  const back = () => setShown(null);

  if (shown === null) return <LineList document={document} details={details} onShow={setShown} />;
  if (shown === 'kind') {
    const choose = (kind: PaperKind) => {
      if (kind !== details.kind || !document.details) {
        haptics.tick();
        dispatch(kindChosen({ id, kind }));
        // Another type has other lines to look for.
        readPaper(id);
      }
      back();
    };
    return (
      <Part title="Type of paper" onBack={back}>
        <Scrolling below={PART_HEADER}>
          {kindNames.map((kind) => (
            <SheetRow
              key={kind}
              title={kinds[kind].title}
              selected={kind === details.kind}
              onPress={() => choose(kind)}
            />
          ))}
        </Scrolling>
      </Part>
    );
  }

  const label = kinds[details.kind].lines.find(([key]) => key === shown)?.[1];
  // The type can change under an open line, when another phone changed it.
  if (!label) return <LineList document={document} details={details} onShow={setShown} />;
  const line = details.lines[shown];
  return (
    <Part title={label} onBack={back}>
      <EditLine
        label={label}
        lineKey={shown}
        line={line}
        suggestion={shown === 'end' ? endOf(details)?.value : undefined}
        onSave={(value) => {
          if (value === line?.value) dispatch(lineConfirmed({ id, key: shown }));
          else dispatch(lineEdited({ id, key: shown, value }));
          back();
        }}
      />
    </Part>
  );
}

type ListProps = {
  document: VaultDocument;
  details: PaperDetails;
  onShow: (shown: LineKey | 'kind') => void;
};

function LineList({ document, details, onShow }: ListProps) {
  const progress = useAppSelector((state) => state.reading.papers[document.id]);
  const { title, lines } = kinds[details.kind];
  const note =
    progress === 'failed'
      ? 'This paper could not be read. You can fill in what it says.'
      : progress
        ? 'Reading details…'
        : null;

  return (
    <Scrolling>
      <View style={styles.header}>
        <AppText
          variant="folderName"
          accessibilityRole="header"
          maxFontSizeMultiplier={1.4}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={styles.kind}>
          {title}
        </AppText>
        <ChangeButton label={`Change type. ${title}`} onPress={() => onShow('kind')} />
      </View>
      {note && (
        <AppText variant="meta" tone="inkSecondary" style={styles.note}>
          {note}
        </AppText>
      )}
      {lines.map(([key, label]) => (
        <LineRow key={key} label={label} {...shownLine(details, key)} onPress={() => onShow(key)} />
      ))}
      <RemindersOff document={document} />
    </Scrolling>
  );
}

/** Shown where a reminder would have come. */
function RemindersOff({ document }: { document: VaultDocument }) {
  const colors = useColors();
  if (!useRemindersOff(document)) return null;
  return (
    <View style={[styles.off, { borderTopColor: colors.line }]}>
      <AppText variant="rowName">Reminders are off</AppText>
      <AppText variant="meta" tone="inkSecondary" style={styles.offText}>
        To hear from Klame before this ends, turn on notifications in Settings.
      </AppText>
      <Button title="Open Settings" variant="quiet" onPress={() => void Linking.openSettings()} />
    </View>
  );
}

/** What an end that the paper does not state follows from. */
const sources: Partial<Record<PaperKind, string>> = {
  service: 'From the guarantee',
  government: 'From how long it is valid',
};

/** What a line says, and the note below it. */
function shownLine(details: PaperDetails, key: LineKey) {
  const line = key === 'end' ? endOf(details) : details.lines[key];
  if (!line?.value) return { value: null, note: null, isUnsure: false };
  const isWorkedOut = key === 'end' && !details.lines.end;
  const isUnsure = !isWorkedOut && !line.sure;
  return {
    value: valueText(key, line.value),
    note: isUnsure ? 'Check this' : isWorkedOut ? (sources[details.kind] ?? 'From the warranty') : null,
    isUnsure,
  };
}

type RowProps = {
  label: string;
  value: string | null;
  note: string | null;
  isUnsure: boolean;
  onPress: () => void;
};

function LineRow({ label, value, note, isUnsure, onPress }: RowProps) {
  const colors = useColors();
  // With large text there is no room for both on one line.
  const stacked = useWindowDimensions().fontScale > 1.4;
  const side = stacked ? styles.left : styles.right;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[label, value ?? 'Add', note].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !stacked && styles.beside,
        { borderTopColor: colors.line, backgroundColor: pressed ? colors.ground : 'transparent' },
      ]}>
      <AppText tone="inkSecondary">{label}</AppText>
      <View style={!stacked && styles.value}>
        <AppText variant={value ? 'rowName' : 'body'} tone={value ? 'ink' : 'inkSecondary'} style={side}>
          {value ?? 'Add'}
        </AppText>
        {note && (
          <AppText variant={isUnsure ? 'label' : 'meta'} tone={isUnsure ? 'ink' : 'inkSecondary'} style={side}>
            {note}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

function ChangeButton({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <PressScale
      accessibilityLabel={label}
      hitSlop={space.sm}
      onPress={onPress}
      style={[styles.change, { backgroundColor: colors.ground }]}>
      <AppText variant="label" maxFontSizeMultiplier={1.4}>
        Change
      </AppText>
    </PressScale>
  );
}

/** One line or the type, in the place of the list. */
function Part({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  const colors = useColors();
  return (
    <View>
      <View style={styles.partHeader}>
        <RoundButton icon="back" label="Back to details" variant="glass" color={colors.ink} onPress={onBack} />
        <AppText
          variant="folderName"
          accessibilityRole="header"
          maxFontSizeMultiplier={1.4}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={styles.partTitle}>
          {title}
        </AppText>
        {/* As wide as the button, so the title is in the middle. */}
        <View style={styles.balance} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginTop: space.xl,
    marginBottom: space.md,
  },
  kind: { flex: 1 },
  change: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.round,
  },
  note: { marginBottom: space.md },
  row: {
    minHeight: touchSize + space.sm,
    justifyContent: 'center',
    gap: space.xs,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  beside: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.lg },
  value: { flex: 1 },
  left: { textAlign: 'left' },
  right: { textAlign: 'right' },
  off: { gap: space.xs, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth },
  offText: { marginBottom: space.md },
  partHeader: { flexDirection: 'row', alignItems: 'center', marginTop: space.md, marginBottom: space.lg },
  partTitle: { flex: 1, textAlign: 'center' },
  balance: { width: touchSize },
});
