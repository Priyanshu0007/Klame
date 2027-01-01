import type { TextLine } from 'text-reader';

import { addLength, daysBetween, type Day } from './days';
import {
  findAmounts,
  findDays,
  findLengths,
  findOrder,
  lengthSource,
  type FoundDay,
  type Rupees,
} from './find-values';
import {
  author,
  bookTitle,
  documentTitle,
  isClear,
  largestText,
  newspaper,
  office,
  publisher,
  school,
  type Found,
} from './headings';
import {
  betweenWords,
  buyerWords,
  companyEnding,
  dueFirst,
  kindWords,
  labelWords,
  noName,
  noWarranty,
  numberWords,
  otherTime,
  otherTotal,
  otherWords,
  partWords,
  plainWords,
  sellerDetails,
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

/** How far down the first page the name of a shop can be. */
const TOP = 0.3;

type Paper = {
  rows: Row[];
  text: string;
  rupees: Rupees;
  order: 'day' | 'month' | null;
  reading: Reading;
};
/**
 * Works out what a paper says. What it does not find is left out. A value is sure only when nothing
 * stands between it and its label, and nothing else on the paper says otherwise.
 */
export function readDetails(pages: TextLine[][], reading: Reading): PaperDetails {
  const rows = rowsOf(pages);
  const text = rows.map(textOf).join('\n');
  const paper: Paper = {
    rows,
    text,
    rupees: rupeesIn(text) ?? reading.rupees,
    order: findOrder(text) ?? orderFromPlace(text),
    reading,
  };
  const kind = reading.kind ?? kindOf({ rows, text });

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

/** Charged only between two parties in India. Foreign sellers print the GSTIN of their customer too. */
const indianTaxes = /\b[cs]gst\b/i;

function rupeesIn(text: string): Rupees | null {
  if (!/₹|\b(rs|inr|rupees?|gstin|[csi]gst)\b/i.test(text)) return null;
  return /\$/.test(text) && !indianTaxes.test(text) ? 'maybe' : 'yes';
}

function orderFromPlace(text: string) {
  if (/\$/.test(text) && !indianTaxes.test(text)) {
    // Canada has such taxes too, and writes dates both ways.
    return /\bsales tax\b/i.test(text) && !/\b(gst|hst|pst)\b/i.test(text) ? 'month' : null;
  }
  return /₹|£|€|\b([csi]?gst|gstin|vat|inr|rs|india|delhi)\b/i.test(text) ? 'day' : null;
}

/** How many lines only a newspaper, or a page of a book, has. */
const MANY_LINES = 110;
/** A title page has fewer. */
const FEW_LINES = 25;

function kindOf({ rows, text }: Pick<Paper, 'rows' | 'text'>): PaperKind {
  const isIn = (word: string) => wordPattern(word).test(text);
  const lines = rows.filter(({ page }) => page === 0).flatMap(({ cells }) => cells).length;
  const isLong = lines >= MANY_LINES;
  const points = (Object.keys(kindWords) as (keyof typeof kindWords)[])
    .map((kind) => {
      const clear = kindWords[kind].clear.filter(isIn).length * 3;
      const common = kindWords[kind].common.filter(isIn).length;
      if (kind === 'book' && lines > FEW_LINES && !/\bisbn\b|all rights reserved/i.test(text)) return { kind, count: 0 };
      // What schools and offices write about is not always theirs to give out.
      if (clear === 0 && (kind === 'government' || kind === 'assignment')) return { kind, count: 0 };
      const isPaper = isLong && kind === 'newspaper' && common > 0;
      // Long texts have all kinds of words in them.
      return { kind, count: clear + (isLong ? Math.min(common, 3) : common) + (isPaper ? 4 : 0) };
    })
    .sort((a, b) => b.count - a.count);
  return points[0].count > Math.max(points[1].count, 1) ? points[0].kind : 'other';
}

const readers: Record<LineKey, (paper: Paper, kind: PaperKind) => Found | undefined> = {
  title: ({ rows }, kind) =>
    kind === 'government' ? documentTitle(rows) : kind === 'book' ? bookTitle(rows) : largestText(rows),
  author: ({ rows }) => author(rows),
  from: readFrom,
  number: readNumber,
  date: (paper, kind) => (kind === 'newspaper' ? readIssue(paper) : readDate(paper)),
  due: (paper) => labelledDay(paper, 'due'),
  start: (paper) => periodOf(paper)?.start ?? labelledDay(paper, 'start'),
  total: readTotal,
  length: (paper, kind) => (kind === 'government' ? readValidity(paper) : readLength(paper)),
  end: readEnd,
};

function readFrom(paper: Paper, kind: PaperKind) {
  if (kind === 'government') return office(paper.rows);
  if (kind === 'assignment') return school(paper.rows);
  if (kind === 'book') return publisher(paper.rows);
  return kind === 'newspaper' ? newspaper(paper.rows) : readName(paper);
}

function readEnd(paper: Paper, kind: PaperKind) {
  if (kind === 'insurance') return periodOf(paper)?.end ?? labelledDay(paper, 'end');
  return kind === 'government' ? labelledDay(paper, 'end') : readWarrantyEnd(paper);
}

// Labels

const anySpace = (word: string) => word.replace(/ /g, '\\s+');
const wordPattern = (word: string) => new RegExp(`(?<!\\p{L})${anySpace(word)}(?!\\p{L})`, 'iu');

const allLabels = [...Object.values(labelWords).flat(), ...otherWords].sort((a, b) => b.length - a.length);
/** The longest one wins, so that "due date" is never "date". */
const labelPattern = new RegExp(`(?<!\\p{L})(${allLabels.map(anySpace).join('|')})(?!\\p{L})`, 'giu');

type Label = {
  word: string;
  /** What follows it, up to the next label. */
  own: string;
  /** Which of the labels in its cell it is. */
  position: number;
  isShared: boolean;
};

const nameOf = (match: RegExpMatchArray) => match[0].toLowerCase().replace(/\s+/g, ' ');

function labelsIn(text: string, key: LineKey): Label[] {
  const all = [...text.matchAll(labelPattern)];
  // "Warranty valid till" is one label.
  const named = all.filter((match) => !labelWords.length.includes(nameOf(match)));
  return all.flatMap((match, index) => {
    const word = nameOf(match);
    const end = match.index + match[0].length;
    const before = text.slice(0, match.index);
    const own = text.slice(end, all[index + 1]?.index);
    if (!labelWords[key].includes(word) || otherTime.test(before)) return [];
    if (key === 'total' && otherTotal.test(text.slice(end))) return [];
    // "Our order no. 435, dated 10.08.2018" is about another paper.
    if (word === 'dated' && /\p{L}/u.test(before)) return [];
    if (plainWords.includes(word) && (/\p{L}[\s-]*$/u.test(before) || !isTight(own))) return [];
    return [{ word, own, position: named.indexOf(match), isShared: named.length > 1 }];
  });
}

/** Whether nothing stands before the first digit that would change what it is. */
const isTight = (text: string) => !/\p{L}/u.test((/^[^\d]*/.exec(text)?.[0] ?? '').replace(betweenWords, ''));

/** A cell with a label of its own has nothing to do with the one before it. */
const isLabelled = ({ text }: TextLine) =>
  text.search(labelPattern) >= 0 || /\p{L}.*((?<!\d):|:(?!\d))/u.test(text);

/** From `list`, until one that `isLast` is true for. */
function until<T>(list: T[], isLast: (item: T) => boolean) {
  const end = list.findIndex(isLast);
  return end < 0 ? list : list.slice(0, end);
}

type Place = { text: string; cells: TextLine[]; isBelow: boolean };

/**
 * What belongs to each label for `key`: what follows it, what is beside it, or else what is below it.
 * `find` gives all values in some text. Several in one place are never sure.
 */
function besideLabels(
  { rows }: Paper,
  key: LineKey,
  find: (text: string, word: string) => Found[]
): (Found & { word: string })[] {
  return rows.flatMap((row) =>
    row.cells.flatMap((cell, index) =>
      labelsIn(cell.text, key).flatMap(({ word, own, position, isShared }) => {
        const beside = until(row.cells.slice(index + 1), isLabelled);
        // A column with this title is full of other amounts.
        const under = word === 'total' ? [] : until(below(rows, row, cell), isLabelled);
        const places: Place[] = [];
        if (key === 'total') {
          // All that is beside it, as a row with a total often has one for the taxes too.
          const cells = until(beside, (other) => !isTight(other.text));
          places.push({ text: [own, ...cells.map((other) => other.text)].join(' | '), cells, isBelow: false });
        } else {
          places.push({ text: own, cells: [], isBelow: false });
          // If the label is a part of a sentence, what is around it is about something else.
          if (isTight(own)) places.push(...beside.map((other) => ({ text: other.text, cells: [other], isBelow: false })));
        }
        if (under.length > 0 && isTight(own)) {
          places.push({ text: under.map((other) => other.text).join(' '), cells: under, isBelow: true });
        }

        for (const { text, cells, isBelow } of places) {
          const values = find(text, word);
          if (values.length === 0) continue;
          const isApart = cells.length > 0;
          const inOrder = isApart && isShared ? values[position] : undefined;
          const chosen = inOrder ?? (key === 'total' ? values[values.length - 1] : values[0]);
          const isOnly = values.every(({ value }) => value === chosen.value);
          const isVague = (isApart && isShared) || (isBelow && plainWords.includes(word));
          const sure = chosen.sure && isOnly && !isVague && isTight(own) && isTight(text) && isClear(cell, ...cells);
          return [{ word, value: chosen.value, sure }];
        }
        return [];
      })
    )
  );
}

/** Those with the label that says it most clearly. Earlier words in `order` do. */
function clearest<T extends { word: string }>(found: T[], order: string[]): T[] {
  const best = Math.min(...found.map(({ word }) => order.indexOf(word)));
  return found.filter(({ word }) => order.indexOf(word) === best);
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

const labelledDay = (paper: Paper, key: LineKey) =>
  agree(clearest(besideLabels(paper, key, (text) => findDays(text).map((day) => readDay(day, paper))), labelWords[key]));

function readDate(paper: Paper): Found | undefined {
  const labelled = labelledDay(paper, 'date');
  if (labelled) {
    const isPast = daysBetween(labelled.value, paper.reading.today) >= 0;
    return { ...labelled, sure: labelled.sure && isPast };
  }
  // Without a label, only when there is no other it could be confused with.
  const all = new Set(findDays(paper.text).map((found) => readDay(found, paper).value));
  const isLabelledOtherwise = /\b(dated?|expiry|exp|due|valid|delivery)\b/i.test(paper.text);
  return all.size === 1 && !isLabelledOtherwise ? { value: [...all][0], sure: false } : undefined;
}

/** The day of a newspaper stands below its name. */
function readIssue(paper: Paper): Found | undefined {
  const top = paper.rows.filter(({ page, y }) => page === 0 && y < TOP);
  return agree(top.flatMap((row) => findDays(textOf(row)).map((day) => readDay(day, paper))));
}

const aboutPeriod = /\b(period|insurance|policy|cover(age)?|valid(ity)?|term|risk)\b/i;
const otherPeriod = /\b(previous|prior|last|old|expiring|expired)\b/i;

/** "From 01/04/2026 To 31/03/2027" */
function periodOf(paper: Paper): { start: Found; end: Found } | undefined {
  const periods = paper.rows.flatMap((row, index) => {
    const text = textOf(row);
    const days = findDays(text).map((found) => readDay(found, paper));
    if (days.length !== 2 || !/\d.*(\b(to|till|until)\b|[–—-]\s).*\d/i.test(text)) return [];
    if (daysBetween(days[0].value, days[1].value) <= 0) return [];
    const above = paper.rows[index - 1];
    const title = above && findDays(textOf(above)).length === 0 ? textOf(above) : '';
    if (otherPeriod.test(text) || otherPeriod.test(title)) return [];
    const sure = days.every((day) => day.sure) && isClear(...row.cells) && aboutPeriod.test(`${title} ${text}`);
    return [{ start: days[0].value, end: days[1].value, sure }];
  });
  // The one that began last is not over yet. Of those, too short is the safer mistake.
  const [chosen] = [...periods].sort((a, b) => daysBetween(a.start, b.start) || daysBetween(b.end, a.end));
  if (!chosen) return undefined;
  const isOnly = periods.every(({ start, end }) => start === chosen.start && end === chosen.end);
  const sure = chosen.sure && isOnly;
  return { start: { value: chosen.start, sure }, end: { value: chosen.end, sure } };
}

// Amounts

function readTotal(paper: Paper, kind: PaperKind): Found | undefined {
  const all = besideLabels(paper, 'total', (text, word) => {
    const amounts = findAmounts(text, paper.rupees);
    if (amounts.length > 0) return amounts.map((amount) => ({ value: amount.text, sure: amount.sure }));
    // A whole number without a currency could also count something, unless the label is clear.
    const plain = word === 'total' ? null : /^[\s|:.=-]*(\d{2,7})\s*$/.exec(text);
    return plain ? [{ value: plain[1], sure: false }] : [];
  });
  const isBill = kind === 'bill';
  // A purchase that was paid has nothing left to pay. That is not what it cost.
  const found = isBill || all.every(({ value }) => isNothing(value)) ? all : all.filter(({ value }) => !isNothing(value));
  const order = isBill ? [...new Set([...dueFirst, ...labelWords.total])] : labelWords.total;
  const best = clearest(found, order);
  // What comes last includes what came before it.
  const chosen = best.at(-1);
  if (!chosen) return undefined;

  const amount = amountIn(chosen.value);
  const agrees = ({ word, value }: (typeof found)[number]) =>
    // The last one is often rounded to a whole number.
    Math.abs(amountIn(value) - amount) < 1 ||
    // A grand total is made of other totals.
    (chosen.word === 'grand total' && /^total( amount)?$/.test(word) && amountIn(value) < amount);
  return { value: chosen.value, sure: best.some(({ sure }) => sure) && found.every(agrees) };
}

/** As a number, whichever way it was written: "1,499.00" and "1.499,00" are the same. */
function amountIn(text: string) {
  const digits = text.replace(/^\D+|[^\d.,]/g, '');
  const cents = /[.,](\d{2})$/.exec(digits)?.[1] ?? '';
  return Number(`${digits.slice(0, cents ? -3 : undefined).replace(/[.,]/g, '')}.${cents || 0}`);
}

const isNothing = (amount: string) => amountIn(amount) === 0;

// Warranties

const warrantyWord = '(?<!\\p{L})(?:warranty|guarantee)(?!\\p{L})';
const maker = "(?:(?:limited|manufacturer(?:['’]?s)?|brand|comprehensive|standard|full|on-?site|product|international|domestic|company|official)\\s+)*";
const onIt = '(?:on|for)\\s+(?:the\\s+|this\\s+|all\\s+)?(?:product|item|unit|work|service|repairs?|appliance|device|machine)s?';
/** What may follow without changing what was said. */
const tail = `(?:\\s+(?:period|cover(?:age)?))?(?:\\s+${onIt})?(?:\\s+(?:from|of|after)\\s[^\\d]*(?:date|day|purchase|invoice|delivery|installation)[^\\d]*)?[\\s.,;:)*]*$`;
/** The ways to say how long a warranty is that leave no doubt. */
const clearWarranties = [
  `(?<!(?:up\\s?to|add|additional|extra|another|plus|[+&])\\s*)${lengthSource}\\s+${maker}${warrantyWord}${tail}`,
  `${warrantyWord}(?:\\s+(?:period|duration|term|cover(?:age)?|${onIt}))*\\s*[:–=-]*\\s*(?:(?:is|of|for|valid for)\\s+)?(?:a period of\\s+)?${lengthSource}${tail}`,
  `(?<!\\p{L})(?:guaranteed|warranted)\\s+for\\s+(?:a period of\\s+)?${lengthSource}${tail}`,
].map((source) => new RegExp(source, 'iu'));
const titleEnd = `${warrantyWord}(?:\\s+(?:period|duration|term|cover(?:age)?))?[^\\p{L}\\d]*$`;
/** "Warranty period", or "Compressor warranty", which says what it is for. */
const warrantyTitle = new RegExp(`^[^\\p{L}\\d]*(?:\\p{L}+\\s+){0,3}${titleEnd}`, 'iu');
const clearTitle = new RegExp(`^\\P{L}*${maker}${titleEnd}`, 'iu');
const onlyLength = new RegExp(`^\\P{L}*?${lengthSource}${tail}`, 'iu');
/** ", 1 year on the product", after a longer one on a part. */
const anotherLength = new RegExp(`^\\W*(?:(?:and|plus)\\s+)?${lengthSource}\\s+(?:on|for|against)\\s`, 'iu');

const sentencesOf = (text: string) => text.split(/[.;]\s+/);

function readLength({ rows }: Paper): Found | undefined {
  const found: Found[] = [];
  const add = (text: string, sure: boolean) =>
    found.push(...findLengths(text).map((value) => ({ value, sure })));

  rows.forEach((row, rowIndex) =>
    row.cells.forEach((cell, index) => {
      const sentences = sentencesOf(cell.text);
      const isAbout = (sentence: string) => labelsIn(sentence, 'length').length > 0 && !noWarranty.test(sentence);
      const about = sentences.filter(isAbout);
      if (about.length === 0) return;

      if (warrantyTitle.test(cell.text)) {
        const beside = until(row.cells.slice(index + 1), isLabelled).find(({ text }) => findLengths(text).length > 0);
        const values = beside ? [{ row, cell: beside }] : columnBelow(rows, rowIndex, cell);
        for (const value of values) {
          if (noWarranty.test(value.cell.text)) continue;
          const isAll = clearTitle.test(cell.text) && !partWords.test(textOf(value.row));
          add(value.cell.text, onlyLength.test(value.cell.text) && isAll && isClear(cell, value.cell));
        }
        return;
      }

      const before = found.length;
      for (const sentence of about) {
        const isSaid = clearWarranties.some((pattern) => pattern.test(sentence));
        add(sentence, isSaid && !partWords.test(textOf(row)) && isClear(cell));
      }
      if (found.length === before) return;
      // The warranty on the rest can follow without the word.
      const next = until(rows.slice(rowIndex + 1, rowIndex + 4).map(textOf), (text) => !anotherLength.test(text));
      for (const text of [...sentences.filter((sentence) => !isAbout(sentence)), ...next]) {
        if (!noWarranty.test(text) && anotherLength.test(text)) add(text, false);
      }
    })
  );

  // Parts often have a longer one of their own. Too short is the safer mistake.
  const [shortest] = [...found].sort((a, b) => daysIn(a.value) - daysIn(b.value));
  if (!shortest) return undefined;
  const isOnly = found.every(({ value }) => daysIn(value) === daysIn(shortest.value));
  return { value: shortest.value, sure: isOnly && found.some(({ sure }) => sure) };
}

const validity = new RegExp(
  `(?:\\bvalid(?:ity)?\\b|\\bwith effect from\\b)[^.;]{0,60}?(?:\\bfor\\b|\\bof\\b|:)\\s*(?:a\\s+)?(?:period\\s+of\\s+)?(${lengthSource})`,
  'giu'
);

/** "Valid for three years", also when the sentence goes on in the next line. */
function readValidity({ rows }: Paper): Found | undefined {
  const text = rows.map(textOf).join(' ');
  return agree([...text.matchAll(validity)].flatMap((match) => findLengths(match[1]).map((value) => ({ value, sure: true }))));
}

const daysIn = (length: string) => daysBetween('2001-01-01', addLength('2001-01-01', length));

/** The lengths in the column under a title, each with its row. */
function columnBelow(rows: Row[], from: number, title: TextLine) {
  const column: { row: Row; cell: TextLine }[] = [];
  let above = { row: rows[from], cell: title };
  for (;;) {
    const cell = below(rows, above.row, title)[0];
    if (!cell || isLabelled(cell) || findLengths(cell.text).length === 0) return column;
    above = { row: rows[rows.indexOf(above.row) + 1], cell };
    column.push(above);
  }
}

function readWarrantyEnd(paper: Paper): Found | undefined {
  const found = paper.rows
    .filter((row) => /\b(warranty|guaranteed?)\b/i.test(textOf(row)) && !noWarranty.test(textOf(row)))
    .flatMap((row) => {
      const end = labelledDay({ ...paper, rows: [row] }, 'end');
      return end ? [{ ...end, sure: end.sure && !partWords.test(textOf(row)) }] : [];
    });
  // As with lengths, too short is the safer mistake.
  const [earliest] = [...found].sort((a, b) => daysBetween(b.value, a.value));
  return agree(found, earliest);
}

// Names and numbers

function readNumber(paper: Paper, kind: PaperKind): Found | undefined {
  const found = besideLabels(paper, 'number', (text) => {
    const value = /[A-Z0-9][A-Z0-9/-]{3,}[A-Z0-9](?: \d[\d/-]*(?![\p{L}\d/.-]))*/iu.exec(text)?.[0];
    if (!value || (value.match(/\d/g) ?? []).length < 3) return [];
    // Readers mix up letters, digits and slashes. Digits alone they get right. After a space it may be something else.
    return [{ value, sure: !/[a-z\s]/i.test(value) }];
  });
  const own = found.filter(({ word }) => numberWords[kind]?.test(word));
  if (own.length > 0 || kind !== 'government') return agree(clearest(own, labelWords.number));
  for (const { text } of paper.rows.flatMap(({ cells }) => cells)) {
    const value = /^(?:ref\.?\s*)?no\b[\s.:]*([A-Z0-9][A-Z0-9/.-]{4,})$/i.exec(text)?.[1];
    if (value && /\d{3}/.test(value)) return { value, sure: false };
  }
  return undefined;
}

const sellerPattern = new RegExp(
  `^\\P{L}*(${[...labelWords.from].sort((a, b) => b.length - a.length).map(anySpace).join('|')})(?!\\p{L})\\s*([:.–-]*)\\s*(.*)$`,
  'iu'
);

/** What a seller does or is not responsible for, as in "Goods once sold by us". */
const aboutSeller = new RegExp(`(?<!\\p{L})(${labelWords.from.map(anySpace).join('|')})(?!\\p{L})`, 'iu');

function readName(paper: Paper): Found | undefined {
  const labelled = labelledNames(paper);
  if (labelled.length > 0) return agree(clearest(labelled, labelWords.from));

  const buyers = new Set(paper.rows.flatMap((row) => row.cells.flatMap((cell) => buyersBelow(paper.rows, row, cell))));
  const names = paper.rows
    .filter((row) => row.page === 0 && row.y < TOP)
    .flatMap((row) => row.cells)
    .filter((cell) => !buyers.has(cell) && !isLabelled(cell))
    .filter(({ text }) => {
      const letters = text.match(/\p{L}/gu)?.length ?? 0;
      const digits = text.match(/\d/g)?.length ?? 0;
      const couldBeName = !noName.test(text) && !buyerWords.test(text) && !aboutSeller.test(text);
      const isValue = findDays(text).length > 0 || findLengths(text).length > 0;
      return letters >= 2 && digits < 3 && text.length <= 50 && couldBeName && !isValue;
    });
  const tallest = Math.max(...names.map(({ height }) => height));
  // Readers measure letters of one size a little differently.
  const name = names.find(({ height }) => height >= tallest * 0.9);
  if (!name) return undefined;
  const value = name.text.replace(/[\s,.:;-]+$/, '');
  return { value: calm(value), sure: companyEnding.test(value) && isClear(name) };
}

/** The name and address of who bought it. */
function buyersBelow(rows: Row[], row: Row, cell: TextLine): TextLine[] {
  if (!buyerWords.test(cell.text)) return [];
  const first = below(rows, row, cell);
  const nextRow = rows[rows.indexOf(row) + 1];
  return [...first, ...first.flatMap((other) => below(rows, nextRow, other))];
}

/** A label for a seller begins its line. In a sentence it is about what a seller does. */
function labelledNames({ rows }: Paper): (Found & { word: string })[] {
  return rows.flatMap((row) =>
    row.cells.flatMap((cell, index) => {
      const match = sellerPattern.exec(cell.text);
      if (!match) return [];
      const [, label, mark, own] = match;
      const word = label.toLowerCase().replace(/\s+/g, ' ');
      if (own) {
        const isSentence = !mark && (/^\p{Ll}/u.test(own) || sellerDetails.test(own));
        if (isSentence || !isName(own)) return [];
        const value = tidyName(own);
        return [{ word, value: calm(value), sure: (mark !== '' || companyEnding.test(value)) && isClear(cell) }];
      }
      const name = [row.cells.slice(index + 1, index + 2), below(rows, row, cell)].flat()
        .find((other) => !isLabelled(other) && !noName.test(other.text));
      if (!name || !isName(name.text)) return [];
      return [{ word, value: calm(tidyName(name.text)), sure: isClear(cell, name) }];
    })
  );
}

const isName = (text: string) => /\p{L}{2}/u.test(text) && text.length <= 60 && !text.includes(':');
const tidyName = (text: string) => text.replace(/^[\s:.–-]+|[\s,.:;-]+$/g, '');

/** "CROMA RETAIL LTD" becomes "Croma Retail Ltd". Other short words stay, as they are often letters, like "IKEA". */
const calm = (name: string) =>
  name
    .replace(/\p{Lu}{5,}|\b(LTD|PVT|CO|INC)\b/gu, (word) => word[0] + word.slice(1).toLowerCase())
    .replace(/(?<=\s)(AND|OF|THE|FOR)(?=\s)/g, (word) => word.toLowerCase());
