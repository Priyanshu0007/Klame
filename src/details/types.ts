export type PaperKind =
  | 'purchase'
  | 'bill'
  | 'insurance'
  | 'service'
  | 'government'
  | 'assignment'
  | 'book'
  | 'newspaper'
  | 'other';
export type LineKey = 'title' | 'author' | 'from' | 'number' | 'date' | 'due' | 'start' | 'total' | 'length' | 'end';

/** How each line is written down: a `Day`, a `Length`, or text. */
export const lineTypes: Record<LineKey, 'day' | 'length' | 'text'> = {
  title: 'text',
  author: 'text',
  from: 'text',
  number: 'text',
  date: 'day',
  due: 'day',
  start: 'day',
  total: 'text',
  length: 'length',
  end: 'day',
};

export type Line = {
  /**
   * As in `lineTypes`. Empty when the user removed it, which a later reading must not undo.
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
  government: {
    title: 'Government document',
    lines: [
      ['title', 'Document'],
      ['from', 'Issued by'],
      ['number', 'Number'],
      ['date', 'Issued'],
      ['length', 'Valid for'],
      ['end', 'Valid until'],
    ],
  },
  assignment: {
    title: 'Assignment',
    lines: [
      ['title', 'Title'],
      ['from', 'School'],
      ['number', 'Course code'],
      ['due', 'Due'],
    ],
  },
  book: {
    title: 'Book',
    lines: [
      ['title', 'Title'],
      ['author', 'Author'],
      ['from', 'Publisher'],
    ],
  },
  newspaper: {
    title: 'Newspaper',
    lines: [
      ['from', 'Newspaper'],
      ['date', 'Date'],
    ],
  },
  other: {
    title: 'Other paper',
    lines: [
      ['title', 'Title'],
      ['date', 'Date'],
      ['total', 'Total'],
    ],
  },
};
