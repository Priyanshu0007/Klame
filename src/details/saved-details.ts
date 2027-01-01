import { toDay } from './days';
import { kinds, type Line, type LineKey, type PaperDetails, type PaperKind } from './types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function isDay(value: string) {
  const parts = /^(\d{4})-(\d\d)-(\d\d)$/.exec(value)?.slice(1).map(Number);
  return parts !== undefined && toDay(parts[0], parts[1], parts[2]) !== null;
}
const isLength = (value: string) => /^P\d{1,3}[YMD]$/.test(value);
const isText = () => true;

const checks: Record<LineKey, (value: string) => boolean> = {
  from: isText,
  number: isText,
  date: isDay,
  due: isDay,
  start: isDay,
  total: isText,
  length: isLength,
  end: isDay,
};

/**
 * Details from another phone. Null when it knows of none, and undefined when it cannot say: its app is
 * older than details, or this one is older than what it wrote.
 */
export function readSavedDetails(value: unknown): PaperDetails | null | undefined {
  if (value === null) return null;
  if (!isRecord(value) || !isRecord(value.lines)) return undefined;
  const { kind, kindMine, lines } = value;
  if (typeof kind !== 'string' || !Object.hasOwn(kinds, kind)) return undefined;

  const known: PaperDetails['lines'] = {};
  for (const [key, line] of Object.entries(lines)) {
    if (!Object.hasOwn(checks, key)) continue;
    if (!isLine(line, checks[key as LineKey])) return undefined;
    const { value: text, sure, mine } = line;
    known[key as LineKey] = { value: text, sure, ...(mine === true && { mine }) };
  }
  return { kind: kind as PaperKind, ...(kindMine === true && { kindMine }), lines: known };
}

const isLine = (line: unknown, isGood: (value: string) => boolean): line is Line =>
  isRecord(line) &&
  typeof line.value === 'string' &&
  typeof line.sure === 'boolean' &&
  (line.value === '' || isGood(line.value));
