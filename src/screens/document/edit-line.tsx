import DateTimePicker from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/button';
import { NameField } from '@/components/name-field';
import { SegmentedControl } from '@/components/segmented-control';
import { dayOf, splitDay, splitLength, type Day, type Length } from '@/details/days';
import { lineTypes, type Line, type LineKey } from '@/details/types';
import { useToday } from '@/hooks/use-today';
import { space, useColors, useIsDark } from '@/theme';

import { PART_HEADER, Scrolling } from './scrolling';

/** What the wheel on iOS and the calendar on Android are made for. In less, Saturday is cut off. */
const DAY_FIELD_WIDTH = Platform.OS === 'ios' ? 320 : 360;

/** The buttons below the calendar, with the gap above them. */
const BUTTONS = 72;

type Props = {
  label: string;
  lineKey: LineKey;
  line: Line | undefined;
  /** To start from when the line says nothing itself. */
  suggestion?: string;
  /** An empty value removes what the line says. */
  onSave: (value: string) => void;
};

/** Corrects, confirms or clears one line of a paper. */
export function EditLine({ label, lineKey, line, suggestion, onSave }: Props) {
  const kind = lineTypes[lineKey];
  const today = useToday();
  const start = line?.value || suggestion || (kind === 'day' ? today : '');
  const [value, setValue] = useState(start);
  const trimmed = value.trim();
  const isRight = line?.value && !line.sure && trimmed === line.value;
  const save = () => {
    if (trimmed) onSave(trimmed);
  };

  const buttons = (
    <View style={styles.buttons}>
      {line?.value ? <Button title="Clear" variant="quiet" onPress={() => onSave('')} /> : null}
      <View style={styles.save}>
        <Button title={isRight ? 'It is right' : 'Save'} disabled={!trimmed} onPress={save} />
      </View>
    </View>
  );

  if (kind === 'day') {
    return (
      <View style={styles.form}>
        {/* On a small phone the calendar does not fit, and would push the buttons off the screen. */}
        <Scrolling below={PART_HEADER + BUTTONS}>
          <DayField value={value} onChange={setValue} />
        </Scrolling>
        {buttons}
      </View>
    );
  }
  return (
    <Scrolling below={PART_HEADER}>
      <View style={styles.form}>
        {kind === 'length' ? (
          <LengthField label={label} value={value} onChange={setValue} onSubmit={save} />
        ) : (
          <NameField label={label} value={value} onChangeText={setValue} onSubmit={save} />
        )}
        {buttons}
      </View>
    </Scrolling>
  );
}

/** A wheel on iOS, which gets to other years sooner than its calendar. Android's has a list of years. */
function DayField({ value, onChange }: { value: Day; onChange: (day: Day) => void }) {
  const colors = useColors();
  const { year, month, day } = splitDay(value);
  const room = useWindowDimensions().width - space.sm * 2;
  return (
    <DateTimePicker
      // At noon, so no time zone or change of the clock makes it another day.
      value={new Date(year, month - 1, day, 12)}
      onValueChange={(_, date) => onChange(dayOf(date.getTime()))}
      mode="date"
      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
      presentation="inline"
      accentColor={colors.ink}
      themeVariant={useIsDark() ? 'dark' : 'light'}
      style={[styles.day, { transform: [{ scale: Math.min(1, room / DAY_FIELD_WIDTH) }] }]}
    />
  );
}

const units = [
  { value: 'Y', label: 'Years' },
  { value: 'M', label: 'Months' },
  { value: 'D', label: 'Days' },
] as const;
type Unit = (typeof units)[number]['value'];

type LengthProps = { label: string; value: Length; onChange: (length: Length) => void; onSubmit: () => void };

function LengthField({ label, value, onChange, onSubmit }: LengthProps) {
  const [count, setCount] = useState(() => (value ? String(splitLength(value).count) : ''));
  const [unit, setUnit] = useState<Unit>(() => (value ? splitLength(value).unit : 'Y'));
  const change = (nextCount: string, nextUnit: Unit) => {
    setCount(nextCount);
    setUnit(nextUnit);
    onChange(Number(nextCount) > 0 ? `P${Number(nextCount)}${nextUnit}` : '');
  };
  return (
    <View style={styles.length}>
      <NameField
        label={label}
        value={count}
        keyboardType="number-pad"
        maxLength={3}
        onChangeText={(text) => change(text.replace(/\D/g, ''), unit)}
        onSubmit={onSubmit}
      />
      <SegmentedControl
        label="Counted in"
        options={[...units]}
        value={unit}
        onChange={(next) => change(count, next)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  length: { gap: space.md },
  day: { width: DAY_FIELD_WIDTH, alignSelf: 'center' },
  buttons: { flexDirection: 'row', gap: space.sm },
  save: { flex: 1 },
});
