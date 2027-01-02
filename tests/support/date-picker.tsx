import { TextInput } from 'react-native';

type Props = { value: Date; onValueChange: (event: object, date: Date) => void };

const write = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');

/** Stands in for the native date picker. A test types the day, such as "2026-03-13". */
export const DateTimePicker = ({ value, onValueChange }: Props) => (
  <TextInput
    accessibilityLabel="Day"
    value={write(value)}
    onChangeText={(text) => {
      const [year, month, day] = text.split('-').map(Number);
      onValueChange({}, new Date(year, month - 1, day, 12));
    }}
  />
);

export default DateTimePicker;
