import type { LineKey, PaperKind } from './types';

/** In lower case. A paper is the kind that most of these are found for. */
export const kindWords: Record<Exclude<PaperKind, 'other'>, string[]> = {
  purchase: [
    'tax invoice', 'invoice no', 'invoice number', 'invoice date', 'order id', 'order no', 'order number',
    'warranty', 'serial no', 'serial number', 'imei', 'model no', 'sold by', 'qty', 'quantity', 'mrp', 'hsn',
    'cash memo',
  ],
  bill: [
    'due date', 'billing period', 'bill no', 'bill number', 'bill date', 'meter', 'units consumed',
    'previous balance', 'consumer no', 'account number', 'tariff', 'current charges', 'usage',
  ],
  insurance: [
    'policy no', 'policy number', 'premium', 'sum insured', 'nominee', 'policyholder', 'policy holder',
    'period of insurance', 'insurer', 'insured',
  ],
  service: [
    'job card', 'job sheet', 'labour', 'labor', 'service charge', 'repair', 'spare parts', 'technician',
    'service report', 'service invoice',
  ],
};

/** Earlier ones say it more clearly, and win. */
export const labelWords: Record<LineKey, string[]> = {
  from: ['sold by', 'seller', 'insurer', 'issued by', 'billed by'],
  number: ['policy number', 'policy no', 'policy #'],
  date: [
    'invoice date', 'bill date', 'purchase date', 'date of purchase', 'order date', 'date of issue',
    'issue date', 'receipt date', 'date of invoice', 'service date', 'dated', 'date',
  ],
  due: ['due date', 'payment due', 'pay by', 'due on', 'due by'],
  start: ['period from', 'valid from', 'start date', 'effective from', 'effective date', 'commencement'],
  total: [
    'grand total', 'total amount payable', 'total amount due', 'total amount', 'amount payable', 'amount due',
    'net payable', 'net amount', 'net total', 'total payable', 'total due', 'invoice total', 'order total',
    'amount paid', 'total',
  ],
  length: ['warranty', 'guarantee', 'guaranteed', 'warranted'],
  end: [
    'valid until', 'valid till', 'valid upto', 'valid up to', 'warranty expires', 'warranty ends',
    'warranty until', 'expiry date', 'expires on', 'end date',
  ],
};

/** They contain a label, but mean something else. */
export const otherWords = [
  'subtotal', 'sub total', 'sub-total', 'tax total', 'total tax', 'total gst', 'total cgst', 'total sgst',
  'total igst', 'total vat', 'total savings', 'total saving', 'total discount', 'total items', 'total item',
  'total qty', 'total quantity', 'total units', 'total pages', 'total before tax', 'total taxable',
  'total amount before tax', 'total premium', 'minimum amount due',
];

/** Too common to trust next to another word: a "delivery date" is not the date, and neither is an "item total". */
export const plainWords = ['date', 'total'];

/** A length of time beside one of these is not how long the warranty is. */
export const noWarranty = /\b(extend(ed)?|optional|available|return(s|ed)?|exchange[ds]?|claims?|within|replacement)\b/i;

/** Headings and details that are printed large or near the top, but are no one's name. */
export const noName =
  /\b(invoice|bill|receipt|memo|policy|schedule|statement|estimate|quotation|original|duplicate|copy|page|welcome|thank|customer|ship|deliver(y|ed)?|order|date|dated|no|number|phone|mobile|tel|e-?mail|gst(in)?|vat|pan|cin|total|amount|warranty|guarantee|certificate|job|card|service report|road|street|floor|nagar|sector|dear|paid|cash|item|description)\b|www\.|@|#/i;

export const companyEnding = /\b(ltd|limited|pvt|llp|inc|llc|gmbh|plc)\b\.?,?$/i;
