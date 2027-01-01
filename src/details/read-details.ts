import type { TextLine } from 'text-reader';

import { addLength, daysBetween, type Day } from './days';
import { findAmounts, findDays, findLengths, findOrder, type FoundDay, type Rupees } from './find-values';
import {
  companyEnding,
  kindWords,
  labelWords,
  noName,
  noWarranty,
  otherWords,
  plainWords,
} from './labels';
import { below, rowsOf, textOf, type Row } from './rows';
import { kinds, type Line, type LineKey, type PaperDetails, type PaperKind } from './types';

export type Reading = {
  today: Day;
  /** Whether people where the phone is write the month first. */
  monthFirst: boolean;
  /** What the phone's region says about amounts without a currency. */
  rupees: Rupees;
  /** Reads it as this kind, which the user chose. */
  kind?: PaperKind;
};

/** How clear a reader has to be about some text for it to be sure. */
const CLEAR = 0.5;
/** How far down the first page the name of a shop can be. */
const TOP = 0.3;

type Paper = {
  rows: Row[];
  text: string;
  rupees: Rupees;
  order: 'day' | 'month' | null;
  reading: Reading;
};
/** Something that was found beside or below a label. */
type Found = { value: string; sure: boolean };
type Spot = { text: string; cell: TextLine; isBelow: boolean };

/** Works out what a paper says. What it does not find is left out, and what may be wrong is not sure. */
export function readDetails(pages: TextLine[][], reading: Reading): PaperDetails {
  const rows = rowsOf(pages);
  const text = rows.map(textOf).join('\n');
  const paper: Paper = {
    rows,
    text,
    rupees: /₹|\b(rs|inr)\b|\b(gstin|[csi]gst|rupees?)\b/i.test(text) ? 'yes' : reading.rupees,
    order: findOrder(text) ?? orderFromTaxes(text),
    reading,
  };
  const kind = reading.kind ?? kindOf(text);

  const found = Object.fromEntries(
    kinds[kind].lines.flatMap(([key]) => {
      const line = readers[key](paper, kind);
      return line ? [[key, line]] : [];
    })
  ) as Partial<Record<LineKey, Line>>;

  const from = (kind === 'insurance' ? found.start : found.date)?.value;
  // It cannot be over before it began, so one of the two was read wrong.
  if (from && found.end && daysBetween(from, found.end.value) < 0) delete found.end;
  return { kind, lines: found };
}

function orderFromTaxes(text: string) {
  if (/\$/.test(text) && /\bsales tax\b/i.test(text)) return 'month';
  return /₹|£|€|\b([csi]?gst|gstin|vat|inr|rs)\b/i.test(text) ? 'day' : null;
}

function kindOf(text: string): PaperKind {
  const counts = (Object.keys(kindWords) as (keyof typeof kindWords)[])
    .map((kind) => ({ kind, count: kindWords[kind].filter((word) => wordPattern(word).test(text)).length }))
    .sort((a, b) => b.count - a.count);
  return counts[0].count > counts[1].count ? counts[0].kind : 'other';
}

const readers: Record<LineKey, (paper: Paper, kind: PaperKind) => Found | undefined> = {
  from: readName,
  number: readNumber,
  date: readDate,
  due: (paper) => labelledDay(paper, 'due'),
  start: (paper) => periodOf(paper)?.start ?? labelledDay(paper, 'start'),
  total: readTotal,
  length: readLength,
  end: (paper, kind) =>
    kind === 'insurance' ? (periodOf(paper)?.end ?? labelledDay(paper, 'end')) : readWarrantyEnd(paper),
};

// Labels

const anySpace = (word: string) => word.replace(/ /g, '\\s+');
const wordPattern = (word: string) => new RegExp(`(?<!\\p{L})${anySpace(word)}(?!\\p{L})`, 'iu');

const allLabels = [...Object.values(labelWords).flat(), ...otherWords].sort((a, b) => b.length - a.length);
/** The longest one wins, so that "due date" is never "date". */
const labelPattern = new RegExp(`(?<!\\p{L})(${allLabels.map(anySpace).join('|')})(?!\\p{L})`, 'giu');

type Label = { word: string; end: number };

function labelsIn(text: string, key: LineKey): Label[] {
  return [...text.matchAll(labelPattern)].flatMap((match) => {
    const word = match[0].toLowerCase().replace(/\s+/g, ' ');
    if (!labelWords[key].includes(word)) return [];
    if (plainWords.includes(word) && /\p{L}[\s-]*$/u.test(text.slice(0, match.index))) return [];
    return [{ word, end: match.index + match[0].length }];
  });
}

/**
 * What stands beside every label for `key`, or else below it. Only the clearest label that has
 * something counts. `find` gets the text of one place and says what it is, if anything.
 */
function besideLabels(
  { rows }: Paper,
  key: LineKey,
  find: (text: string, word: string) => Found | undefined
): Found[] {
  const found = rows.flatMap((row) =>
    row.cells.flatMap((cell, index) =>
      labelsIn(cell.text, key).flatMap(({ word, end }) => {
        const spots: Spot[] = [
          { text: cell.text.slice(end), cell, isBelow: false },
          ...row.cells.slice(index + 1).map((other) => ({ text: other.text, cell: other, isBelow: false })),
          // A column with this title is full of other amounts.
          ...(word === 'total' ? [] : below(rows, row, cell)).map((other) => ({
            text: other.text,
            cell: other,
            isBelow: true,
          })),
        ];
        for (const spot of spots) {
          const value = find(spot.text, word);
          if (!value) continue;
          const isClear = Math.min(cell.confidence, spot.cell.confidence) >= CLEAR;
          const isVague = spot.isBelow && plainWords.includes(word);
          return [{ rank: labelWords[key].indexOf(word), ...value, sure: value.sure && isClear && !isVague }];
        }
        return [];
      })
    )
  );
  const best = Math.min(...found.map(({ rank }) => rank));
  return found.filter(({ rank }) => rank === best).map(({ value, sure }) => ({ value, sure }));
}

/** One value for all that was found. They have to agree for it to be sure. */
function agree(found: Found[], chosen: Found | undefined = found[0]): Found | undefined {
  if (!chosen) return undefined;
  const isSame = found.every(({ value }) => value === chosen.value);
  return { value: chosen.value, sure: isSame && found.some(({ sure }) => sure) };
}

// Dates

function readDay({ day, other }: FoundDay, { order, reading }: Paper): Found {
  if (!other) return { value: day, sure: true };
  const monthFirst = order ? order === 'month' : reading.monthFirst;
  return { value: monthFirst ? other : day, sure: order !== null };
}

const firstDay = (text: string, paper: Paper) => findDays(text).map((found) => readDay(found, paper))[0];

const labelledDay = (paper: Paper, key: LineKey) =>
  agree(besideLabels(paper, key, (text) => firstDay(text, paper)));

function readDate(paper: Paper): Found | undefined {
  const labelled = labelledDay(paper, 'date');
  if (labelled) {
    const isPast = daysBetween(labelled.value, paper.reading.today) >= 0;
    return { ...labelled, sure: labelled.sure && isPast };
  }
  // Without a label, only when there is no other it could be confused with.
  const all = new Set(findDays(paper.text).map((found) => readDay(found, paper).value));
  const isLabelledOtherwise = /\b(date|expiry|exp|due|valid|delivery)\b/i.test(paper.text);
  return all.size === 1 && !isLabelledOtherwise ? { value: [...all][0], sure: false } : undefined;
}

/** "From 01/04/2026 To 31/03/2027" */
function periodOf(paper: Paper): { start: Found; end: Found } | undefined {
  for (const row of paper.rows) {
    const text = textOf(row);
    const days = findDays(text).map((found) => readDay(found, paper));
    if (days.length !== 2 || !/\d.*(\b(to|till|until)\b|[–—-]\s).*\d/i.test(text)) continue;
    if (daysBetween(days[0].value, days[1].value) <= 0) continue;
    const isClear = row.cells.every((cell) => cell.confidence >= CLEAR);
    const [start, end] = days.map((day) => ({ ...day, sure: day.sure && isClear }));
    return { start, end };
  }
  return undefined;
}

// Amounts

function readTotal(paper: Paper): Found | undefined {
  const found = besideLabels(paper, 'total', (text, word) => {
    const amount = findAmounts(text, paper.rupees)[0];
    if (amount) return { value: amount.text, sure: amount.sure };
    // A whole number without a currency could also count something, unless the label is clear.
    const plain = word === 'total' ? null : /^[\s:.=-]*(\d{2,7})\s*$/.exec(text);
    return plain ? { value: plain[1], sure: false } : undefined;
  });
  // What comes last includes what came before it.
  return agree(found, found.at(-1));
}

// Warranties

function readLength({ rows }: Paper): Found | undefined {
  const found = rows.flatMap((row) =>
    row.cells.flatMap((cell, index) =>
      sentencesOf(cell.text)
        .filter((sentence) => labelsIn(sentence, 'length').length > 0 && !noWarranty.test(sentence))
        .flatMap((sentence) => {
          const beside = [...row.cells.slice(0, index), ...row.cells.slice(index + 1)];
          for (const [text, other] of [
            [sentence, cell] as const,
            ...beside.map((c) => [c.text, c] as const),
            ...below(rows, row, cell).map((c) => [c.text, c] as const),
          ]) {
            if (noWarranty.test(text)) continue;
            const lengths = findLengths(text);
            const sure = Math.min(cell.confidence, other.confidence) >= CLEAR;
            if (lengths.length > 0) return lengths.map((value) => ({ value, sure }));
          }
          return [];
        })
    )
  );
  // Parts often have a longer one of their own. Too short is the safer mistake.
  const start = '2001-01-01';
  const shortest = [...found].sort((a, b) =>
    daysBetween(addLength(start, b.value), addLength(start, a.value))
  )[0];
  return agree(found, shortest);
}

const sentencesOf = (text: string) => text.split(/[.;]\s+/);

function readWarrantyEnd(paper: Paper): Found | undefined {
  const about = paper.rows.filter((row) => labelsIn(textOf(row), 'length').length > 0 || /\bwarranty\b/i.test(textOf(row)));
  return labelledDay({ ...paper, rows: about }, 'end');
}

// Names and numbers

function readNumber(paper: Paper): Found | undefined {
  return agree(
    besideLabels(paper, 'number', (text) => {
      const value = /[A-Z0-9][A-Z0-9/-]{3,}[A-Z0-9]/gi.exec(text)?.[0];
      if (!value || (value.match(/\d/g) ?? []).length < 3) return undefined;
      // Readers mix up letters, digits and slashes. Digits alone they get right.
      return { value, sure: !/[a-z]/i.test(value) };
    })
  );
}

function readName(paper: Paper): Found | undefined {
  const labelled = besideLabels(paper, 'from', (text) => {
    const value = text.replace(/^[\s:.–-]+|[\s,.:;-]+$/g, '');
    // Ending like this, it is the title of the next column.
    return /\p{L}{2}/u.test(value) && !/:\s*$/.test(text) ? { value: calm(value), sure: true } : undefined;
  });
  if (labelled.length > 0) return agree(labelled);

  const names = paper.rows
    .filter((row) => row.page === 0 && row.y < TOP)
    .flatMap((row) => row.cells)
    .filter(({ text }) => {
      const letters = text.match(/\p{L}/gu)?.length ?? 0;
      const digits = text.match(/\d/g)?.length ?? 0;
      return letters >= 2 && digits < 3 && text.length <= 50 && !noName.test(text) && findDays(text).length === 0;
    });
  const tallest = Math.max(...names.map(({ height }) => height));
  // Readers measure letters of one size a little differently.
  const name = names.find(({ height }) => height >= tallest * 0.9);
  if (!name) return undefined;
  const value = name.text.replace(/[\s,.:;-]+$/, '');
  return { value: calm(value), sure: companyEnding.test(value) && name.confidence >= CLEAR };
}

/** "CROMA RETAIL LTD" becomes "Croma Retail Ltd". Other short words stay, as they are often letters, like "IKEA". */
const calm = (name: string) =>
  name
    .replace(/\p{Lu}{5,}|\b(LTD|PVT|CO|INC)\b/gu, (word) => word[0] + word.slice(1).toLowerCase())
    .replace(/(?<=\s)(AND|OF|THE|FOR)(?=\s)/g, (word) => word.toLowerCase());
