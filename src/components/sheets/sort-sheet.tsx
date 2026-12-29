import { Sheet } from '@/components/sheet';
import { SheetRow } from '@/components/sheet-row';
import { haptics } from '@/haptics';
import type { SortKey } from '@/store/types';

export const sortLabels: Record<SortKey, { full: string; short: string }> = {
  newest: { full: 'Newest first', short: 'Newest' },
  oldest: { full: 'Oldest first', short: 'Oldest' },
  name: { full: 'Name, A to Z', short: 'Name' },
  largest: { full: 'Largest first', short: 'Largest' },
};

const sortKeys = Object.keys(sortLabels) as SortKey[];

type Props = {
  open: boolean;
  value: SortKey;
  onChange: (sort: SortKey) => void;
  onClose: () => void;
};

export function SortSheet({ open, value, onChange, onClose }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="Sort files by">
      {sortKeys.map((key) => (
        <SheetRow
          key={key}
          title={sortLabels[key].full}
          selected={key === value}
          onPress={() => {
            if (key !== value) haptics.tick();
            onChange(key);
            onClose();
          }}
        />
      ))}
    </Sheet>
  );
}
