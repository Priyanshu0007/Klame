import type { TextLine } from 'text-reader';

const COLUMNS = 80;
const ROW = 0.03;

/**
 * A made-up paper, as a reader sees it. Each line is a row, two or more spaces begin the next column,
 * and `# ` makes a row large.
 */
export function paper(text: string): TextLine[] {
  return text
    .replace(/^\n/, '')
    .split('\n')
    .flatMap((row, index) => {
      const isLarge = row.startsWith('# ');
      const height = isLarge ? 0.026 : 0.013;
      return [...row.replace(/^# /, '').matchAll(/\S+(?: \S+)*/g)].map((cell) => ({
        text: cell[0],
        x: cell.index / COLUMNS,
        y: 0.05 + index * ROW,
        width: cell[0].length / COLUMNS,
        height,
        confidence: 1,
      }));
    });
}

export const purchaseText = `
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
Return within 30 days with this invoice. Thank you for shopping.`;
