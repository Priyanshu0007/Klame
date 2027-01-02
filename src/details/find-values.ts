import { toDay, type Day, type Length } from './days';

/** `other` is there when the day and the month could also be the other way around. */
export type FoundDay = { day: Day; other?: Day };
/** As printed, with its currency. `sure` is whether that was read, and so cannot be one of the digits. */
export type FoundAmount = { text: string; sure: boolean };

const monthStarts = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const monthName =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const year = '(\\d{4}|\\d{2})(?!\\d)';

const dayPatterns: { pattern: RegExp; read: (parts: string[]) => FoundDay | null }[] = [
  {
    // 2026-03-25
    pattern: /(?<![\d/.-])(\d{4})([-/.])(\d{1,2})\2(\d{1,2})(?!\d)/gi,
    read: ([y, , m, d]) => only(toDay(Number(y), Number(m), Number(d))),
  },
  {
    // 25/03/2026, 25.03.26
    pattern: new RegExp(`(?<![\\d/.-])(\\d{1,2})\\s?([-/.])\\s?(\\d{1,2})\\s?\\2\\s?${year}`, 'gi'),
    read: ([a, , b, y]) => eitherWay(fullYear(y), Number(a), Number(b)),
  },
  {
    // 25 March 2026, 25-Mar-26. A small raised "th" is often read as quotes and the like.
    pattern: new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th|["'’“”*°][a-z]{0,2}|[th])?[\\s-]{0,2}${monthName}[\\s,.'-]{0,3}${year}`, 'gi'),
    read: ([d, m, y]) => only(toDay(fullYear(y), monthOf(m), Number(d))),
  },
  {
    // March 25, 2026
    pattern: new RegExp(`(?<![a-z])${monthName}[\\s.]{0,2}(\\d{1,2})(?:st|nd|rd|th)?[\\s,]{1,2}${year}`, 'gi'),
    read: ([m, d, y]) => only(toDay(fullYear(y), monthOf(m), Number(d))),
  },
];

const only = (day: Day | null) => (day ? { day } : null);
const fullYear = (text: string) => (text.length === 2 ? 2000 + Number(text) : Number(text));
const monthOf = (name: string) => monthStarts.indexOf(name.slice(0, 3).toLowerCase()) + 1;

function eitherWay(y: number, a: number, b: number): FoundDay | null {
  const dayFirst = toDay(y, b, a);
  const monthFirst = toDay(y, a, b);
  if (!dayFirst || !monthFirst || dayFirst === monthFirst) return only(dayFirst ?? monthFirst);
  return { day: dayFirst, other: monthFirst };
}

/** In the order in which they are written. */
export function findDays(text: string): FoundDay[] {
  const found = dayPatterns.flatMap(({ pattern, read }) =>
    [...text.matchAll(pattern)].map((match) => ({ at: match.index, value: read(match.slice(1)) }))
  );
  return found
    .sort((a, b) => a.at - b.at)
    .flatMap(({ value }) => (value ? [value] : []));
}

/** Whether dates in numbers begin with the day or the month, when one of them gives it away. */
export function findOrder(text: string): 'day' | 'month' | null {
  const inNumbers = [...text.matchAll(dayPatterns[1].pattern)].map(([, a, , b]) => [Number(a), Number(b)]);
  const dayFirst = inNumbers.some(([a, b]) => a > 12 && a <= 31 && b <= 12);
  const monthFirst = inNumbers.some(([a, b]) => b > 12 && b <= 31 && a <= 12);
  if (dayFirst === monthFirst) return null;
  return dayFirst ? 'day' : 'month';
}

const sign = '₹|Rs\\.?|INR|US\\$|USD|\\$|€|EUR|£|GBP';
/** With thousands, with cents, or with neither. The last is an amount only next to a currency. */
const number = '\\d{1,3}(?:[.,]\\d{2,3})*[.,]\\d{3}(?:[.,]\\d{2})?|\\d+[.,]\\d{2}|\\d+';
const units = 'nos?|pcs?|pieces?|units?|items?|sets?|box(?:es)?|pkts?|kgs?|gms?|ltrs?|mtrs?|kwh|hrs?|days?';
const notInside = `(?!\\d|[.,]\\d|/\\d|:\\d|\\s?%|\\s?(?:${units})(?!\\p{L}))`;
const amountPattern = new RegExp(
  `(?:(?<!\\p{L})(${sign})\\s?|(?<![\\p{L}\\d])([^\\s\\d(-]))?(?<![\\d.,/:-])(${number})${notInside}(?:\\s?(€|EUR|USD|INR)(?!\\p{L}))?`,
  'giu'
);

/** Whether amounts are in rupees: the paper says so, or only the phone's region suggests it. */
export type Rupees = 'yes' | 'maybe' | 'no';

/**
 * Not every reader knows the rupee sign. It may be missing, or have become another character or one
 * more digit, so in rupees an amount without it is not sure.
 */
export function findAmounts(text: string, rupees: Rupees): FoundAmount[] {
  // Readers sometimes see a space after a comma, or a dot in its place.
  const tidy = text
    .replace(/(\d,) (?=\d{2,3}\b)/g, '$1')
    .replace(/(\d)\.(?=\d{3}\.\d{2}(?!\d))/g, '$1,')
    .replace(/([₹$£]) (?=\d)/g, '$1');

  return [...tidy.matchAll(amountPattern)].flatMap(([whole, before, odd, digits, after]): FoundAmount[] => {
    const currency = before ?? after;
    // Readers that do not know ₹ take it for €. Only Indian numbers have groups of two.
    if (currency === '€' && (rupees === 'yes' || /\d,\d{2},\d{3}/.test(digits))) {
      return [{ text: `₹${digits}`, sure: false }];
    }
    const isPlain = !/[.,]/.test(digits);
    if (isPlain && !currency) return [];
    if (rupees === 'no' || (currency && currency !== '$')) {
      return [{ text: currency ? whole.trim() : digits, sure: true }];
    }
    if (currency && rupees === 'maybe') return [{ text: whole.trim(), sure: false }];
    const isSign = currency !== undefined || (odd !== undefined && !/[.,:;/#]/.test(odd));
    if (isSign) return [{ text: `₹${digits}`, sure: rupees === 'yes' }];
    // Nobody in India writes 754,990: it would be 7,54,990. So the 7 is the sign.
    return [{ text: `₹${digits.replace(/^\d(?=\d{2},\d{3}(?!,))/, '')}`, sure: false }];
  });
}

const numberWords = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** A length of time, as "2 years" or "twelve (12) months", for use in other patterns. */
export const lengthSource = `(?<![\\p{L}\\d.])(?<count>\\d{1,3}|${numberWords.join('|')})\\s?(?:\\(\\w+\\)\\s?)?-?\\s?(?<unit>years?|yrs?|months?|mths?|days?)(?!\\p{L})`;
const lengthPattern = new RegExp(lengthSource, 'giu');

export function findLengths(text: string): Length[] {
  return [...text.matchAll(lengthPattern)].flatMap(([, count, unit]) => {
    const value = /\d/.test(count) ? Number(count) : numberWords.indexOf(count.toLowerCase());
    return value > 0 ? [`P${value}${unit[0].toUpperCase()}`] : [];
  });
}
