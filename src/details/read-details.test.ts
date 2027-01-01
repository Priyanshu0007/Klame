import { readDetails, type Reading } from './read-details';
import { paper } from './test-paper';
import type { LineKey } from './types';

const reading: Reading = { today: '2026-12-31', monthFirst: false, rupees: 'no' };
const read = (text: string, over: Partial<Reading> = {}) => readDetails([paper(text)], { ...reading, ...over });
const line = (text: string, key: LineKey, over: Partial<Reading> = {}) => read(text, over).lines[key];

describe('whole papers', () => {
  test('a purchase', () => {
    expect(
      read(`
# CROMA                         Tax Invoice
Infiniti Retail Limited, 12 Linking Road, Mumbai 400050
GSTIN: 27AAACI1234F1Z5
Invoice No: INV-20931           Invoice Date: 12/03/2026
Item                            Amount
Samsung Washing Machine         ₹46,602
CGST 9%                         ₹4,194
SGST 9%                         ₹4,194
Subtotal                        ₹46,602
Grand Total                     ₹54,990
Warranty: 2 years from date of purchase
Return within 30 days with this invoice. Thank you for shopping.`)
    ).toEqual({
      kind: 'purchase',
      lines: {
        from: { value: 'Croma', sure: false },
        date: { value: '2026-03-12', sure: true },
        total: { value: '₹54,990', sure: true },
        length: { value: 'P2Y', sure: true },
      },
    });
  });

  test('a bill, whose due date is not its date', () => {
    expect(
      read(`
# City Power Limited
Electricity Bill
Bill No               88120934
Due Date              05-Jan-2027
Bill Date             18-Dec-2026
Billing Period        15-Nov-2026 to 15-Dec-2026
Units Consumed        212
Previous Balance      Rs. 0.00
Amount Payable        Rs. 2,140.00`)
    ).toEqual({
      kind: 'bill',
      lines: {
        from: { value: 'City Power Limited', sure: true },
        date: { value: '2026-12-18', sure: true },
        due: { value: '2027-01-05', sure: true },
        total: { value: 'Rs. 2,140.00', sure: true },
      },
    });
  });

  test('an insurance policy', () => {
    expect(
      read(`
# Acorn General Insurance Ltd
Motor Policy Schedule
Policy Number: 2026/0098812     Nominee: R. Shah
Period of Insurance: From 01/04/2026 To 31/03/2027
Sum Insured                     ₹6,50,000
Total Premium                   ₹18,420.00`)
    ).toEqual({
      kind: 'insurance',
      lines: {
        from: { value: 'Acorn General Insurance Ltd', sure: true },
        number: { value: '2026/0098812', sure: true },
        start: { value: '2026-04-01', sure: true },
        end: { value: '2027-03-31', sure: true },
      },
    });
  });

  test('a repair', () => {
    expect(
      read(`
# QuickFix Motors LLP
Job Card No 4471                Date: 2 Nov 2026
Labour                          ₹1,200.00
Spare parts                     ₹850.00
Total                           ₹2,050.00
Guarantee on work: 90 days`)
    ).toEqual({
      kind: 'service',
      lines: {
        from: { value: 'QuickFix Motors LLP', sure: true },
        date: { value: '2026-11-02', sure: true },
        total: { value: '₹2,050.00', sure: true },
        length: { value: 'P90D', sure: true },
      },
    });
  });

  test('a paper that says nothing', () => {
    expect(readDetails([], reading)).toEqual({ kind: 'other', lines: {} });
    expect(readDetails([[]], reading)).toEqual({ kind: 'other', lines: {} });
    expect(read('Dear neighbour, the lift is out of order.')).toEqual({ kind: 'other', lines: {} });
  });

  test('details can be on any page', () => {
    const pages = [paper('# CROMA\nTax Invoice'), paper('Invoice Date: 12 Mar 2026'), paper('Warranty 1 year')];
    const { lines } = readDetails(pages, reading);
    expect(lines.date?.value).toBe('2026-03-12');
    expect(lines.length?.value).toBe('P1Y');
  });
});

describe('kind', () => {
  test('a kind the user chose is used', () => {
    const { kind, lines } = read('Tax Invoice\nWarranty 2 years\nDue Date: 5 Jan 2027\nTotal ₹500', { kind: 'bill' });
    expect(kind).toBe('bill');
    expect(lines.due?.value).toBe('2027-01-05');
    expect(lines.length).toBeUndefined();
  });

  test('a paper that could be two kinds is neither', () => {
    expect(read('Tax Invoice\nPremium').kind).toBe('other');
  });
});

describe('dates', () => {
  const bought = (date: string, rest = '') => `Tax Invoice\nInvoice Date: ${date}\n${rest}`;

  test('one that can be read two ways follows the phone, and has to be checked', () => {
    expect(line(bought('03/04/2026'), 'date')).toEqual({ value: '2026-04-03', sure: false });
    expect(line(bought('03/04/2026'), 'date', { monthFirst: true })).toEqual({ value: '2026-03-04', sure: false });
  });

  test.each(['Delivered 25/03/2026', 'Total ₹500', 'GST 10%', 'VAT 20%', 'Total £12.00'])(
    '“%s” tells that the day comes first',
    (rest) =>
      expect(line(bought('03/04/2026', rest), 'date', { monthFirst: true })).toEqual({ value: '2026-04-03', sure: true })
  );

  test.each(['Delivered 03/25/2026', 'Sales Tax $4.00'])('“%s” tells that the month comes first', (rest) =>
    expect(line(bought('03/04/2026', rest), 'date')).toEqual({ value: '2026-03-04', sure: true })
  );

  test('one that is still to come has to be checked', () => {
    expect(line(bought('12 Mar 2027'), 'date')).toEqual({ value: '2027-03-12', sure: false });
  });

  test('below its label', () => {
    expect(line('Tax Invoice\nInvoice No    Invoice Date\nA-20931       12 Mar 2026', 'date')).toEqual({
      value: '2026-03-12',
      sure: true,
    });
  });

  test('another date is not taken for the date of purchase', () => {
    expect(line('Tax Invoice\nDelivery Date: 14 Mar 2026\nInvoice Date: 12 Mar 2026', 'date')?.value).toBe('2026-03-12');
    expect(line('Tax Invoice\nDelivery Date: 14 Mar 2026\nExpiry Date: 1 Jan 2028', 'date')).toBeUndefined();
  });

  test('the only date of a paper is used, but has to be checked', () => {
    expect(line('Tax Invoice\n12 Mar 2026\nCroma', 'date')).toEqual({ value: '2026-03-12', sure: false });
  });

  test('two invoice dates have to be checked', () => {
    expect(line('Tax Invoice\nInvoice Date 12 Mar 2026\nInvoice Date 14 Mar 2026', 'date')).toEqual({
      value: '2026-03-12',
      sure: false,
    });
  });

  test('one that was hard to read has to be checked', () => {
    const lines = paper('Tax Invoice\nInvoice Date: 12 Mar 2026').map((l) => ({ ...l, confidence: 0.3 }));
    expect(readDetails([lines], reading).lines.date).toEqual({ value: '2026-03-12', sure: false });
  });
});

describe('totals', () => {
  const total = (text: string, over?: Partial<Reading>) => line(`Tax Invoice\n${text}`, 'total', over);

  test('the grand total counts, not what it is made of', () => {
    expect(total('Subtotal ₹100.00\nSub Total ₹100.00\nTotal Tax ₹18.00\nTotal ₹118.00\nGrand Total ₹120.00')).toEqual({
      value: '₹120.00',
      sure: true,
    });
    expect(total('Subtotal ₹100.00\nTotal Savings ₹18.00')).toBeUndefined();
  });

  test('two different totals have to be checked', () => {
    expect(total('Total ₹100.00\nTotal ₹118.00')).toEqual({ value: '₹118.00', sure: false });
    expect(total('Total ₹118.00\nTotal ₹118.00')).toEqual({ value: '₹118.00', sure: true });
  });

  test('the title of a column is not the total', () => {
    expect(total('Item      Price     Total\nKettle    ₹900.00   ₹900.00')).toBeUndefined();
  });

  test('a rupee sign that was not read has to be checked', () => {
    expect(total('CGST 9%\nGrand Total    54,990.00')).toEqual({ value: '₹54,990.00', sure: false });
    expect(total('CGST 9%\nGrand Total    754,990.00')).toEqual({ value: '₹54,990.00', sure: false });
    expect(total('Grand Total    54,990.00', { rupees: 'maybe' })).toEqual({ value: '₹54,990.00', sure: false });
  });

  test('Australian dollars stay dollars', () => {
    expect(total('GST 10%\nTotal   $12.50')).toEqual({ value: '$12.50', sure: true });
  });

  test('a whole number beside a clear label is used, but has to be checked', () => {
    expect(total('Net Payable    1250')).toEqual({ value: '1250', sure: false });
    expect(total('Total    12')).toBeUndefined();
  });
});

describe('warranties', () => {
  const length = (text: string) => line(`Tax Invoice\n${text}`, 'length');

  test('before or after the word', () => {
    expect(length('2 years warranty')).toEqual({ value: 'P2Y', sure: true });
    expect(length('Warranty Period    24 months')).toEqual({ value: 'P24M', sure: true });
    expect(length('Warranty\n1 year')).toEqual({ value: 'P1Y', sure: true });
  });

  test('in a sentence', () => {
    const text = 'This product is guaranteed for a period of two years from the date of purchase.';
    expect(line(text, 'length', { kind: 'purchase' })).toEqual({ value: 'P2Y', sure: true });
  });

  test('of several the shortest counts, and has to be checked', () => {
    expect(length('Warranty: 10 years on motor, 1 year on product')).toEqual({ value: 'P1Y', sure: false });
    expect(length('Warranty 1 year\nCompressor warranty 120 months')).toEqual({ value: 'P1Y', sure: false });
  });

  test.each([
    'Extended warranty available for 3 years',
    'Return within 30 days',
    'Warranty claims must be made within 7 days',
    'Exchange in 15 days. No warranty.',
  ])('“%s” is no warranty', (text) => expect(length(text)).toBeUndefined());

  test('a warranty next to another rule is still found', () => {
    expect(length('1 year warranty. Return within 30 days.')).toEqual({ value: 'P1Y', sure: true });
  });

  test('its last day, when the paper says so', () => {
    expect(line('Tax Invoice\nInvoice Date 12 Mar 2026\nWarranty valid till 11 Mar 2028', 'end')).toEqual({
      value: '2028-03-11',
      sure: true,
    });
    expect(line('Tax Invoice\nMilk, expiry date 20 Mar 2026', 'end')).toBeUndefined();
  });
});

describe('names and numbers', () => {
  test('a labelled seller is sure', () => {
    expect(line('# amazon\nTax Invoice\nSold By: Cloudtail India Private Limited,', 'from')).toEqual({
      value: 'Cloudtail India Private Limited',
      sure: true,
    });
  });

  test('a seller below its label, next to the title of another column', () => {
    const text = `
Sold By :                       Billing Address :
Appario Retail Private Ltd      R Shah`;
    expect(line(text, 'from')).toEqual({ value: 'Appario Retail Private Ltd', sure: true });
  });

  test('a name in capitals is calmed down', () => {
    expect(line('# LG ELECTRONICS INDIA PVT LTD', 'from', { kind: 'purchase' })?.value).toBe(
      'LG Electronics India Pvt Ltd'
    );
    expect(line('# STAR HEALTH AND ALLIED INSURANCE CO', 'from', { kind: 'insurance' })?.value).toBe(
      'STAR Health and Allied Insurance Co'
    );
  });

  test('the largest name at the top is used, but has to be checked', () => {
    expect(line('# TAX INVOICE\n# IKEA\nBill To: R. Shah\nPhone 9876543210', 'from')).toEqual({
      value: 'IKEA',
      sure: false,
    });
  });

  test('without a name at the top there is none', () => {
    expect(line('Tax Invoice\nInvoice No 20931\n12/03/2026', 'from')).toBeUndefined();
  });

  test('a policy number with letters has to be checked, as readers mix them up with digits', () => {
    expect(line('Policy No: ACI2026/0098812\nPremium ₹500', 'number')).toEqual({
      value: 'ACI2026/0098812',
      sure: false,
    });
    expect(line('Policy No\n00981234\nPremium ₹500', 'number')).toEqual({ value: '00981234', sure: true });
  });
});
