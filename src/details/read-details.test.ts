import { readDetails, type Reading } from './read-details';
import { paper, purchaseText } from './test-paper';
import type { LineKey } from './types';

const reading: Reading = { today: '2026-12-31', monthFirst: false, rupees: 'no' };
const read = (text: string, over: Partial<Reading> = {}) => readDetails([paper(text)], { ...reading, ...over });
const line = (text: string, key: LineKey, over: Partial<Reading> = {}) => read(text, over).lines[key];

describe('whole papers', () => {
  test('a purchase', () => {
    expect(read(purchaseText)).toEqual({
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
    expect(read('Tax Invoice\nJob Card\nRepair').kind).toBe('other');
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

/** Papers that once gave a wrong value without "Check this". */
describe('what is next to a label is not always what it names', () => {
  const inPurchase = (key: LineKey, text: string, over?: Partial<Reading>) =>
    line(`Tax Invoice\n${text}`, key, { kind: 'purchase', ...over });

  test.each([
    ['Warranty: 10 years on motor; 1 year on product', 'P1Y'],
    ['Warranty: 10 years on motor. 1 year on product', 'P1Y'],
    ['Warranty: 10 years on motor,\n1 year on product', 'P1Y'],
    ['Item             Warranty\nAC compressor    10 years\nTelevision       1 year', 'P1Y'],
    ['Warranty\nAC compressor 10 years\nTelevision 1 year', 'P1Y'],
    ['5 year warranty on compressor', 'P5Y'],
    ['Motor            10 years warranty', 'P10Y'],
    ['Add 2 years warranty for ₹999', 'P2Y'],
    ['Up to 3 years warranty', 'P3Y'],
    ['Additional 1 year warranty', 'P1Y'],
    ['Product warranty    1 year\nCompressor warranty    10 years', 'P1Y'],
    ['Compressor warranty    10 years', 'P10Y'],
  ])('“%s” has to be checked', (text, value) => {
    expect(inPurchase('length', text)).toEqual({ value, sure: false });
  });

  test.each([
    '30 day money back guarantee',
    'Delivery guaranteed in 2 days',
    'Register your product in 30 days to activate the warranty',
    'Warranty repairs take 15 days',
    'Warranty void after 6 months without service',
    'No warranty after 30 days',
    'Products older than 3 years are out of warranty',
    'Warranty: as per manufacturer    Payment Terms: 30 days',
    'Warranty: as per manufacturer\nPayment Terms 30 days',
  ])('“%s” says nothing about how long the warranty is', (text) => {
    expect(inPurchase('length', text)).toBeUndefined();
  });

  test.each([
    ['1 Year Warranty\n30-Day Satisfaction Guarantee', 'P1Y'],
    ['1 year limited warranty from the date of delivery', 'P1Y'],
    ['Warranty: 1 year\nPayment Terms 30 days', 'P1Y'],
    ['Warranty: 12 months\n1 year warranty', 'P12M'],
    ['Item         Warranty\nTelevision   1 year', 'P1Y'],
    ['Product warranty    1 year', 'P1Y'],
  ])('“%s” is clear', (text, value) => {
    expect(inPurchase('length', text)).toEqual({ value, sure: true });
  });

  test.each([
    ['Total    $540.00\nAmount Due    $0.00', '$540.00', true],
    ['Total    £900.00\nAmount Paid    £200.00', '£900.00', false],
    ['Net Amount    £100.00\nVAT    £20.00\nTotal    £120.00', '£120.00', false],
    ['Net Total    £100.00\nVAT    £20.00\nTotal    £120.00', '£120.00', false],
    ['Total Amount (before tax)    £100.00\nTotal    £120.00', '£120.00', true],
    ['Total (incl. VAT)    £120.00', '£120.00', true],
    ['TOTAL:    ₹1,525.42    ₹10,000.00', '₹10,000.00', false],
    ['TOTAL: ₹1,525.42 ₹10,000.00', '₹10,000.00', false],
    ['Total    ₹8,474.58    ₹1,525.42    ₹10,000.00', '₹10,000.00', false],
    ['Total 2.00 120.00', '120.00', false],
    ['Total    £900.00\nAmount Payable    £800.00', '£800.00', false],
    ['Grand Total    ₹1,000.00\nDiscount    ₹100.00\nNet Payable    ₹900.00', '₹1,000.00', false],
  ])('the total of “%s”', (text, value, sure) => {
    expect(inPurchase('total', text)).toEqual({ value, sure });
  });

  test.each([
    ['Total exc. VAT    £250.00\nVAT 20%    £50.00\nTotal inc. VAT    £300.00', '£300.00'],
    ['Total    ₹24,990.40\nRound Off    -0.40\nGrand Total    ₹24,990.00', '₹24,990.00'],
  ])('the total of “%s” is clear', (text, value) => {
    expect(inPurchase('total', text)).toEqual({ value, sure: true });
  });

  test('what an item costs before a discount is no total', () => {
    expect(inPurchase('total', 'Total MRP    ₹1,999.00\nYou pay    ₹1,499.00')).toBeUndefined();
  });

  test('what has to be paid after the due date is not the amount of a bill', () => {
    const text = 'Bill No 88120934\nAmount Payable    Rs. 2,140.00\nTotal amount payable after due date    Rs. 2,240.00';
    expect(line(text, 'total', { kind: 'bill' })).toEqual({ value: 'Rs. 2,140.00', sure: true });
  });

  test('on a bill, what is due counts more than what was used', () => {
    const text = 'Total    £80.00\nAmount Due    £95.00';
    expect(line(text, 'total', { kind: 'bill' })).toEqual({ value: '£95.00', sure: false });
  });

  test.each(['Manufacture', 'Birth', 'Delivery', 'Expiry', 'Supply'])('the date of %s is not the date', (what) => {
    expect(inPurchase('date', `Date of ${what}: 20 Mar 2024`)).toBeUndefined();
    expect(inPurchase('date', `Date of ${what}: 20 Mar 2024\nInvoice Date: 12 Mar 2026`)).toEqual({
      value: '2026-03-12',
      sure: true,
    });
  });

  test('dates of other bills and visits do not count', () => {
    const bill = 'Previous Bill Date: 12 Feb 2026\nPrevious due date: 28 Feb 2026';
    expect(line(bill, 'date', { kind: 'bill' })).toBeUndefined();
    expect(line(bill, 'due', { kind: 'bill' })).toBeUndefined();
    expect(line('Next service date: 12 Mar 2027', 'date', { kind: 'service' })).toBeUndefined();
  });

  test('a date beside a label of its own belongs to that one', () => {
    const text = `
Invoice Date    Delivery Date: 20 Mar 2026
12 Mar 2026`;
    expect(inPurchase('date', text)).toEqual({ value: '2026-03-12', sure: true });
    const sentence = 'Payment due within 14 days. Bill Date: 12 Mar 2026';
    expect(line(sentence, 'due', { kind: 'bill' })).toBeUndefined();
    expect(line(sentence, 'date', { kind: 'bill' })).toEqual({ value: '2026-03-12', sure: true });
  });

  test('the time beside a date does not make it something else', () => {
    expect(inPurchase('date', 'Invoice Date    15 Mar 2026 10:30 AM')).toEqual({ value: '2026-03-15', sure: true });
  });

  test('two labels that were read as one line have their dates in the same order', () => {
    const text = 'Bill Date Due Date\n12 Mar 2026 28 Mar 2026';
    expect(line(text, 'date', { kind: 'bill' })).toEqual({ value: '2026-03-12', sure: false });
    expect(line(text, 'due', { kind: 'bill' })).toEqual({ value: '2026-03-28', sure: false });
  });

  test('an offer that ends is not the end of the warranty', () => {
    expect(inPurchase('end', 'Buy extended warranty, offer valid till 31 Mar 2026')).toBeUndefined();
  });

  test('the end of the warranty can be beside its label', () => {
    expect(inPurchase('end', 'Warranty valid till    09 Jan 2028')).toEqual({ value: '2028-01-09', sure: true });
  });

  test('the end of the warranty on a part has to be checked, and the earliest end counts', () => {
    const battery = 'Battery warranty valid till 11 Mar 2030';
    expect(inPurchase('end', battery)).toEqual({ value: '2030-03-11', sure: false });
    expect(inPurchase('end', `${battery}\nWarranty valid till 11 Mar 2028`)).toEqual({
      value: '2028-03-11',
      sure: false,
    });
  });

  test('the period of the previous policy does not count', () => {
    const previous = 'Previous policy period: 01/04/2025 to 31/03/2026\n';
    const text = `${previous}Period of Insurance: 01/04/2026 to 31/03/2027`;
    expect(line(text, 'start', { kind: 'insurance' })).toEqual({ value: '2026-04-01', sure: true });
    expect(line(text, 'end', { kind: 'insurance' })).toEqual({ value: '2027-03-31', sure: true });
    expect(line(previous, 'end', { kind: 'insurance' })).toBeUndefined();
    expect(line('Expiring policy\n01/04/2025 to 31/03/2026', 'end', { kind: 'insurance' })).toBeUndefined();
  });

  test('two periods have to be checked', () => {
    const text = 'Own damage cover 01/04/2026 to 31/03/2027\nThird party cover 01/04/2026 to 31/03/2029';
    expect(line(text, 'end', { kind: 'insurance' })).toEqual({ value: '2027-03-31', sure: false });
  });

  test.each([
    'Goods once sold by us will not be taken back',
    'Please contact the seller for returns',
    'Seller GSTIN: 27AAACI1234F1Z5',
    'Seller shall not be liable for loss',
    'Bill To:\nAcme Solutions Pvt Ltd\nPune',
    'Buyer\nAcme Solutions Pvt Ltd',
    'Warranty period    1 year',
  ])('“%s” names no shop', (text) => {
    expect(inPurchase('from', text)).toBeUndefined();
  });

  test('the insurer is not what the insurer does', () => {
    const text = '# Acorn General Insurance Ltd\nThe insurer shall not be liable for loss';
    expect(line(text, 'from', { kind: 'insurance' })).toEqual({ value: 'Acorn General Insurance Ltd', sure: true });
  });

  test('a policy number in groups is whole, and that of the previous policy is not it', () => {
    expect(line('Policy No: 12345 67890 12', 'number', { kind: 'insurance' })).toEqual({
      value: '12345 67890 12',
      sure: false,
    });
    const text = 'Previous Policy No: 2025/0098812\nPolicy No: 2026/0098812';
    expect(line(text, 'number', { kind: 'insurance' })).toEqual({ value: '2026/0098812', sure: true });
  });

  test('dollars stay dollars for a customer in India', () => {
    expect(inPurchase('total', 'Customer GSTIN: 27AAACI1234F1Z5\nTotal    $120.00')).toEqual({
      value: '$120.00',
      sure: false,
    });
    expect(inPurchase('total', 'Total    $120.00\nAbout INR 10,020.00')).toEqual({ value: '$120.00', sure: false });
  });

  test('with dollars, GST does not tell which comes first, as Canada writes both', () => {
    const text = 'Invoice Date: 03/04/2026\nGST 5%    $5.00';
    expect(inPurchase('date', text)).toEqual({ value: '2026-04-03', sure: false });
    expect(inPurchase('date', text, { monthFirst: true })).toEqual({ value: '2026-03-04', sure: false });
  });

  test('a number of pieces is no amount', () => {
    expect(inPurchase('total', 'Grand Total    2.00 NOS    ₹ 1,69,998.60')).toEqual({ value: '₹1,69,998.60', sure: true });
    expect(inPurchase('total', 'Grand Total    2.00 NOS')).toBeUndefined();
    expect(inPurchase('total', 'Total 12.50 Kg')).toBeUndefined();
  });

  test('the date of an order that a letter is about is not its own', () => {
    const reference = 'As per our purchase order no. 435, dated 10.08.2018';
    expect(inPurchase('date', `Date: 08.01.2019\n${reference}`)).toMatchObject({ value: '2019-01-08' });
    expect(inPurchase('date', `${reference}\nRs 500.00`)).toBeUndefined();
    expect(inPurchase('date', 'Order NO. 14358, DATED 13.03.2026 STANDS CANCELLED')).toBeUndefined();
  });

  test('a € in an Indian number is a ₹ that was read wrong', () => {
    expect(inPurchase('total', 'Total    5,52,000.00 €')).toEqual({ value: '₹5,52,000.00', sure: false });
    expect(inPurchase('total', 'GSTIN 27AAACI1234F1Z5\nTotal    € 4,000.00')).toEqual({ value: '₹4,000.00', sure: false });
    expect(inPurchase('total', 'Total    € 4,000.00')).toEqual({ value: '€ 4,000.00', sure: true });
  });

  test.each([
    'Seller Tax Invoice Number\n5071',
    'Seller Details\nShipped By',
    'Mode/Terms of Payment\n30 days',
    'State Name : Delhi, Code : 07',
  ])('“%s” is no name of a shop', (text) => {
    expect(inPurchase('from', text)).toBeUndefined();
  });
});
