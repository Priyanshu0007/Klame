import type { Rupees } from './find-values';

/** How people where the phone is write dates and amounts. It decides only what the paper leaves open. */
export type Region = { monthFirst: boolean; rupees: Rupees };

const phone = () => Intl.DateTimeFormat().resolvedOptions();

export function regionOf(locale = phone().locale, timeZone = phone().timeZone): Region {
  // Many phones in India are set to English (United States).
  const isIndia = /-IN\b/.test(locale) || /^Asia\/(Kolkata|Calcutta)$/.test(timeZone);
  const order = new Intl.DateTimeFormat(locale).formatToParts(new Date(0)).map(({ type }) => type);
  return {
    monthFirst: !isIndia && order.indexOf('month') < order.indexOf('day') && order[0] !== 'year',
    rupees: isIndia ? 'maybe' : 'no',
  };
}
