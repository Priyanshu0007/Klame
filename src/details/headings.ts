import type { TextLine } from 'text-reader';

import { findDays, findLengths } from './find-values';
import {
  companyEnding,
  companyWords,
  documentWords,
  newspaperName,
  noTitle,
  officeWords,
  publisherWords,
  schoolWords,
} from './labels';
import { below, type Row } from './rows';

/** Something that was found on a paper. */
export type Found = { value: string; sure: boolean };

/** How clear a reader has to be about some text for it to be sure. */
const CLEAR = 0.5;
/** How much larger than the rest a title is when there is no doubt about it. */
const STANDS_OUT = 1.3;
/** With more lines than this, readers measure some as much larger than they are. */
const FULL_PAGE = 20;

export const isClear = (...cells: TextLine[]) => cells.every(({ confidence }) => confidence >= CLEAR);

const smallWords = /^(and|of|the|for|in|on|by|to|a|an|with|from|at|or)$/i;

/** "THE ORIGIN OF SPECIES" becomes "The Origin of Species". What is not all in capitals stays. */
export function titled(text: string) {
  if (/\p{Ll}{2}/u.test(text)) return text;
  return text.replace(/\p{L}[\p{L}'’]*/gu, (word, at: number) => {
    if (at > 0 && smallWords.test(word)) return word.toLowerCase();
    // Letters that are no word, as in "MBBS".
    const isShort = word.length > 1 && !/[AEIOUY]/.test(word);
    return isShort && !/^(LTD|PVT|MR|DR|ST)$/.test(word) ? word : word[0] + word.slice(1).toLowerCase();
  });
}

const tidy = (text: string) => text.replace(/^[\s:.,–•*-]+|[\s,.:;*-]+$/g, '');
const lettersIn = (text: string) => text.match(/\p{L}/gu)?.length ?? 0;

type Lines = { row: Row; cell: TextLine }[];

/** All on the first page, from the top down to `bottom`. */
const firstPage = (rows: Row[], bottom = 1): Lines =>
  rows.filter(({ page, y }) => page === 0 && y < bottom).flatMap((row) => row.cells.map((cell) => ({ row, cell })));

/** Letters that are printed one below the other, or turned. */
const isSideways = ({ text, width, height }: TextLine) => lettersIn(text) >= 3 && height > width;

const middleHeight = (rows: Row[]) => {
  const upright = firstPage(rows).filter(({ cell }) => !isSideways(cell));
  const heights = upright.map(({ cell }) => cell.height).sort((a, b) => a - b);
  return heights[Math.floor(heights.length / 2)] ?? 0;
};

/** Could be a title, as far as its words tell. */
const isTitle = (line: TextLine) =>
  !isSideways(line) && hasTitleWords(line.text);

const hasTitleWords = (text: string) =>
  lettersIn(text) >= 3 &&
  text.length <= 70 &&
  !noTitle.test(text) &&
  // A part of a sentence. Names of files and the like are no titles either.
  !/[,;-]$|\.\s+\p{L}|_|\p{L}\/\p{L}/u.test(text) &&
  // Readers make such words of letters they cannot read, as in the drawn name of a newspaper.
  !/\p{Ll}\p{Lu}/u.test(text) &&
  // Columns, numbers and lists.
  !/\||,.*,/.test(text) &&
  lettersIn(text) > (text.match(/\d/g)?.length ?? 0) * 2 &&
  findDays(text).length === 0 &&
  findLengths(text).length === 0;

type Largest = {
  /** How much larger than the rest of the text it has to be. */
  atLeast?: number;
  skip?: RegExp;
  /** Of two that are about as large, the one that is right above this. */
  above?: TextLine;
};

/** The largest text in the upper half, with the lines of the same size right below it. */
export function largestText(rows: Row[], { atLeast = 1.25, skip = /^$/, above }: Largest = {}): Found | undefined {
  const all = firstPage(rows, 0.6).filter(({ cell }) => lettersIn(cell.text) >= 3);
  const lines = all.filter(({ cell }) => isTitle(cell) && !skip.test(cell.text));
  const tallest = Math.max(...lines.map(({ cell }) => cell.height));
  const isStart = ({ cell }: Lines[number], size: number) =>
    cell.height >= tallest * size && /^\P{L}*\p{Lu}/u.test(cell.text);
  const first = above
    ? lines.findLastIndex((line) => line.cell.y < above.y && isStart(line, 0.8))
    : lines.findIndex((line) => isStart(line, 0.85));
  const enough = all.length > FULL_PAGE ? Math.max(atLeast, 1.6) : atLeast;
  if (first < 0 || tallest < middleHeight(rows) * enough) return undefined;

  const title = [lines[first]];
  for (const next of lines.slice(first + 1)) {
    const last = title[title.length - 1];
    const isNext = next.row !== last.row && next.cell.y - last.cell.y < last.cell.height * 3;
    if (!isNext || next.cell.height < tallest * 0.85 || title.length === 3) break;
    title.push(next);
  }
  const rest = lines.filter((line) => !title.some(({ cell }) => cell === line.cell)).map(({ cell }) => cell.height);
  const last = title[title.length - 1].cell;
  const next = lines.find(({ cell }) => cell.y > last.y && cell.y - last.y < last.height * 3);
  // "PRIDE", with "AND PREJUDICE" a little smaller below it.
  const isWhole = !next || next.cell.height < tallest / 2;
  const sure = isWhole && tallest >= Math.max(...rest, 0) * STANDS_OUT && isClear(...title.map(({ cell }) => cell));
  return { value: titled(title.map(({ cell }) => tidy(cell.text)).join(' ')), sure };
}

/** "FIRE SAFETY CERTIFICATE", on a line of its own. */
export function documentTitle(rows: Row[]): Found | undefined {
  const line = firstPage(rows, 0.6).find(({ cell }) => {
    const text = cell.text.replace(/^sub(ject)?\s*:\s*/i, '');
    return documentWords.test(text) && !/\b(or|shall|upon|must|is|are|be)\b/i.test(text) && text.split(/\s+/).length <= 8 && /^\p{Lu}/u.test(text) && !/[:,]|\d{3}/.test(text);
  });
  if (!line) return largestText(rows, { skip: officeWords });
  const value = titled(tidy(line.cell.text.replace(/^sub(ject)?\s*:\s*/i, '')));
  return { value, sure: isClear(line.cell) };
}

/** The first line that names an office, school and so on. */
function firstNamed(lines: Lines, words: RegExp, isSure: RegExp): Found | undefined {
  const line = lines.find(({ cell: { text } }) => words.test(text) && text.length <= 80 && !/[:;]|[.,]$|\d{3}/.test(text));
  if (!line) return undefined;
  const value = titled(tidy(line.cell.text));
  return { value, sure: isSure.test(value) && isClear(line.cell) };
}

export const office = (rows: Row[]) =>
  firstNamed(firstPage(rows, 0.35), officeWords, /\b(government|govt|ministry) of\b/i);

export function school(rows: Row[]) {
  // A word alone is a part of a logo.
  const lines = firstPage(rows).filter(({ cell }) => /\p{L}\s+\p{L}/u.test(cell.text));
  const large = /\b(university|college|institute)\b/i;
  return firstNamed(lines, large, large) ?? firstNamed(lines, schoolWords, large);
}

export function publisher(rows: Row[]) {
  const lines = firstPage(rows).filter(({ cell }) => cell.y > 0.5 && !/^["“'‘]/.test(cell.text));
  return firstNamed(lines, companyWords, companyEnding) ?? firstNamed(lines, publisherWords, companyEnding);
}

export function bookTitle(rows: Row[]) {
  return largestText(rows, { atLeast: 1, above: byLine(rows)?.cell });
}

export function author(rows: Row[]): Found | undefined {
  const by = byLine(rows);
  return by && { value: titled(tidy(by.name.text)), sure: isClear(by.cell, by.name) };
}

/** After "by", on the same line or below it. "With an introduction by" names someone else. */
function byLine(rows: Row[]) {
  for (const { row, cell } of firstPage(rows)) {
    const own = /^(?:written )?by\b[\s:]*(.*)$/i.exec(cell.text);
    if (!own) continue;
    const name = own[1] ? { ...cell, text: own[1] } : below(rows, row, cell)[0];
    if (!name || /\d|&/.test(name.text) || name.text.split(/\s+/).length > 5 || !/^\p{Lu}/u.test(name.text)) continue;
    if (publisherWords.test(name.text) || companyWords.test(name.text)) continue;
    return { cell, name };
  }
  return undefined;
}

/** Its name is often drawn, so that only its articles and footers say it in letters that can be read. */
export function newspaper(rows: Row[]): Found | undefined {
  const named = (lines: Lines) =>
    lines.flatMap(({ cell }) => {
      const name = newspaperName.exec(cell.text)?.[0];
      return name ? [{ value: titled(name), sure: isClear(cell) }] : [];
    });
  const [atTop] = named(firstPage(rows, 0.2).filter(({ cell }) => cell.text.length <= 40));
  if (atTop) return atTop;
  // Articles name other newspapers, but its own name is on every page.
  const names = named(rows.flatMap((row) => row.cells.map((cell) => ({ row, cell })))).map(({ value }) => value);
  const times = (name: string) => names.filter((other) => other === name).length;
  const [most] = [...names].sort((a, b) => times(b) - times(a));
  if (most) return { value: most, sure: false };
  const largest = largestText(rows.filter(({ y }) => y < 0.2));
  return largest && { ...largest, sure: false };
}
