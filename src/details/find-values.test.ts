import { findAmounts, findDays, findLengths, findOrder } from './find-values';

describe('days', () => {
  test.each([
    '25/03/2026',
    '03/25/2026',
    '2026-03-25',
    '25-Mar-26',
    '25.03.2026',
    '25 / 03 / 2026',
    '25th March 2026',
    '25 Mar, 2026',
    'March 25, 2026',
    'Dated: 25MAR2026.',
  ])('%s is 25 March', (text) => expect(findDays(text)).toEqual([{ day: '2026-03-25' }]));

  test.each(["15' Oct. 2019", '15" Oct. 2019', '15"h Oct. 2019', '15* Oct 2019', '15t Oct. 2019', '15hOct. 2019'])(
    'a small raised "th" is often read as something else: %s',
    (text) => expect(findDays(text)).toEqual([{ day: '2019-10-15' }])
  );

  test('a day that can be read two ways says both, with the day first', () => {
    expect(findDays('03/04/2026')).toEqual([{ day: '2026-04-03', other: '2026-03-04' }]);
    expect(findDays('03/03/2026')).toEqual([{ day: '2026-03-03' }]);
  });

  test('finds all of them, in their order', () => {
    expect(findDays('From 01-Apr-2026 to 31/03/2027')).toEqual([{ day: '2026-04-01' }, { day: '2027-03-31' }]);
  });

  test.each([
    '31/02/2026',
    '99/99/2026',
    '1800 102 4567',
    '12:30',
    '25/03/1889',
    'AB-12/03/20264',
    '₹12,03,2026',
    'Summary 25, 2026',
  ])('%s is no day', (text) => expect(findDays(text)).toEqual([]));
});

test('a date that can only be read one way tells the order of the others', () => {
  expect(findOrder('25/03/2026')).toBe('day');
  expect(findOrder('03/25/2026')).toBe('month');
  expect(findOrder('03/04/2026 and 25 March 2026')).toBeNull();
  expect(findOrder('25/03/2026 and 03/25/2026')).toBeNull();
});

describe('amounts', () => {
  const sure = (text: string) => [{ text, sure: true }];
  const unsure = (text: string) => [{ text, sure: false }];

  test.each(['₹54,990', '₹1,54,990.00', 'Rs. 1,54,990.00', '$12.50', '€ 1.299,00', 'INR 2140', '12,50 €', '£1,200'])(
    '%s is found as printed',
    (text) => expect(findAmounts(`Total: ${text}`, 'no')).toEqual(sure(text))
  );

  test('an amount without a sign is found too', () => {
    expect(findAmounts('46,602.00', 'no')).toEqual(sure('46,602.00'));
    expect(findAmounts('2140.00', 'no')).toEqual(sure('2140.00'));
  });

  test.each(['GST 18%', 'CGST 9.00 %', '12/03/2026', '25.03.2026', '9876543210', '12:30', 'Qty 2', 'Invoice 20931', '4 Doors 45'])(
    '%s is no amount',
    (text) => {
      expect(findAmounts(text, 'no')).toEqual([]);
      expect(findAmounts(text, 'yes')).toEqual([]);
    }
  );

  test('what was read badly is put right', () => {
    expect(findAmounts('₹4, 194.00', 'yes')).toEqual(sure('₹4,194.00'));
    expect(findAmounts('₹18.420.00', 'yes')).toEqual(sure('₹18,420.00'));
    expect(findAmounts('₹ 11999.00', 'yes')).toEqual(sure('₹11999.00'));
    expect(findAmounts('₹54,990/-', 'yes')).toEqual(sure('₹54,990'));
  });

  // Android's reader does not know the rupee sign. It leaves it out, or takes it for something else.
  test('in rupees, a sign that was read as another character is the rupee sign', () => {
    expect(findAmounts('Z46,602.00', 'yes')).toEqual(sure('₹46,602.00'));
    expect(findAmounts('·54,990.00', 'yes')).toEqual(sure('₹54,990.00'));
    expect(findAmounts('$4,194.00', 'yes')).toEqual(sure('₹4,194.00'));
  });

  test('in rupees, an amount without its sign is never sure, as its first digit may be the sign', () => {
    expect(findAmounts('54,990.00', 'yes')).toEqual(unsure('₹54,990.00'));
    expect(findAmounts('74,194.00', 'yes')).toEqual(unsure('₹74,194.00'));
    expect(findAmounts('76,50,000', 'yes')).toEqual(unsure('₹76,50,000'));
  });

  test('when only the phone is in India, nothing but the sign itself is sure', () => {
    expect(findAmounts('₹54,990', 'maybe')).toEqual(sure('₹54,990'));
    expect(findAmounts('54,990', 'maybe')).toEqual(unsure('₹54,990'));
    expect(findAmounts('Z54,990', 'maybe')).toEqual(unsure('₹54,990'));
    expect(findAmounts('$12.50', 'maybe')).toEqual(unsure('$12.50'));
    expect(findAmounts('€12.50', 'maybe')).toEqual(sure('€12.50'));
  });

  test('in rupees, thousands that nobody writes like that began with the sign', () => {
    expect(findAmounts('754,990.00', 'yes')).toEqual(unsure('₹54,990.00'));
  });
});

describe('lengths', () => {
  test.each([
    ['2 years', ['P2Y']],
    ['1-year', ['P1Y']],
    ['one year', ['P1Y']],
    ['1 (One) Year', ['P1Y']],
    ['24 months', ['P24M']],
    ['90 days', ['P90D']],
    ['3 yrs', ['P3Y']],
    ['1 year on product, 10 years on motor', ['P1Y', 'P10Y']],
    ['0 years', []],
    ['Model 2 yearly', []],
    ['someone year', []],
  ])('%s', (text, lengths) => expect(findLengths(text)).toEqual(lengths));
});
