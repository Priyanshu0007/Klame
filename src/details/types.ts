export type PaperKind = 'purchase' | 'bill' | 'insurance' | 'service' | 'other';
export type LineKey = 'from' | 'number' | 'date' | 'due' | 'start' | 'total' | 'length' | 'end';

export type Line = {
  /**
   * A `Day` for date, due, start and end, a `Length` for length, and text for the rest. Empty when the
   * user removed it, which a later reading must not undo.
   */
  value: string;
  /** False for what has to be checked. */
  sure: boolean;
  /** Entered or confirmed by the user. */
  mine?: true;
};

export type PaperDetails = {
  kind: PaperKind;
  /** Chosen by the user. */
  kindMine?: true;
  lines: Partial<Record<LineKey, Line>>;
};

/** What each kind of paper has, in the order in which it is shown. */
export const kinds: Record<PaperKind, { title: string; lines: [LineKey, string][] }> = {
  purchase: {
    title: 'Product purchase',
    lines: [
      ['from', 'Shop'],
      ['date', 'Bought'],
      ['total', 'Total'],
      ['length', 'Warranty'],
      ['end', 'Covered until'],
    ],
  },
  bill: {
    title: 'Bill',
    lines: [
      ['from', 'Company'],
      ['date', 'Bill date'],
      ['due', 'Due'],
      ['total', 'Amount'],
    ],
  },
  insurance: {
    title: 'Insurance',
    lines: [
      ['from', 'Insurer'],
      ['number', 'Policy number'],
      ['start', 'Starts'],
      ['end', 'Ends'],
    ],
  },
  service: {
    title: 'Service or repair',
    lines: [
      ['from', 'Company'],
      ['date', 'Date'],
      ['total', 'Total'],
      ['length', 'Guarantee'],
      ['end', 'Covered until'],
    ],
  },
  other: {
    title: 'Other paper',
    lines: [
      ['date', 'Date'],
      ['total', 'Total'],
    ],
  },
};
