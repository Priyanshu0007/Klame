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
  from: ['sold by', 'seller name', 'insurer name', 'seller', 'insurer', 'issued by', 'billed by'],
  number: ['policy number', 'policy no', 'policy #'],
  date: [
    'invoice date', 'bill date', 'purchase date', 'date of purchase', 'order date', 'date of issue',
    'issue date', 'receipt date', 'date of invoice', 'service date', 'dated', 'date',
  ],
  due: ['due date', 'payment due', 'pay by', 'due on', 'due by'],
  start: ['period from', 'valid from', 'start date', 'effective from', 'effective date', 'commencement'],
  total: [
    'grand total', 'invoice total', 'order total', 'total amount payable', 'amount payable', 'net payable',
    'total payable', 'total amount', 'total', 'total amount due', 'total due', 'amount due', 'net amount',
    'net total', 'amount paid',
  ],
  length: ['warranty', 'guarantee', 'guaranteed', 'warranted'],
  end: [
    'valid until', 'valid till', 'valid upto', 'valid up to', 'warranty expires', 'warranty ends',
    'warranty until', 'expiry date', 'expires on', 'end date',
  ],
};

/** On a bill, what is left to pay says more than what was used. */
export const dueFirst = ['total amount payable', 'total amount due', 'amount payable', 'amount due', 'total payable', 'total due'];

/** They contain a label, but mean something else. */
export const otherWords = [
  'subtotal', 'sub total', 'sub-total', 'tax total', 'total tax', 'total gst', 'total cgst', 'total sgst',
  'total igst', 'total vat', 'total savings', 'total saving', 'total discount', 'total items', 'total item',
  'total qty', 'total quantity', 'total units', 'total pages', 'total before tax', 'total taxable',
  'total amount before tax', 'total premium', 'minimum amount due',
];

/** Too common to trust next to another word: a "delivery date" is not the date, and neither is an "item total". */
export const plainWords = ['date', 'dated', 'total'];

/** Before a label, it is about another bill, policy or visit. */
export const otherTime = /(?<!\p{L})(previous|prev\.?|prior|last|next|old|expiring|expected|proposed)\s*$/iu;

/** After a label for a total, it is not what has to be paid. */
export const otherTotal = /^\s*[([]?\s*(before(?!\s+due)|exc(l\w*)?|without|after|mrp|saved|savings?)(?!\p{L})/iu;

/** Words that may stand between a label and what it names. */
export const betweenWords =
  /\([^)]*\)|(?<!\p{L})(on|is|by|in|only|rs|inr|us|usd|cad|aud|eur|gbp|rupees|inc(l|luding|lusive)?\.?( of)?( all)?( taxes| tax| vat| gst)?|(mon|tue|wed|thu|fri|sat|sun)\p{L}*|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\p{L}*)(?!\p{L})/giu;

/** A length of time beside one of these is not how long the warranty is. */
export const noWarranty =
  /\b(extend(ed)?|optional|available|offer|return(s|ed)?|exchange[ds]?|claims?|within|replacement|money|refund|satisfaction|register|registration|activate|activation|void|older|expired|takes?|dispatch|no (warranty|guarantee)|not (covered|under)|out of (warranty|guarantee)|deliver(y|ed) (is )?guaranteed|(after|over|more than) \d+)\b/i;

/** They often have a warranty of their own, that says nothing about the rest. */
export const partWords =
  /\b(motor|compressor|batter(y|ies)|panel|parts?|spares?|accessor(y|ies)|charger|adapt[eo]r|tube|engine|frame|screen|display|lens|tank|element|pump|remote|cable|magnetron|inverter|labou?r|t[iy]res?|body|paint|structure|hinges?|cushions?|upholstery)\b/i;

/** Headings and details that are printed large or near the top, but are no one's name. */
export const noName =
  /\b(invoice|bill|receipt|memo|policy|schedule|statement|estimate|quotation|original|duplicate|copy|page|welcome|thank|customer|ship|deliver(y|ed)?|order|date|dated|no|number|phone|mobile|tel|e-?mail|gst(in)?|vat|pan|cin|total|amount|warranty|guarantee|certificate|job|card|service report|road|street|floor|nagar|sector|dear|paid|cash|item|description)\b|www\.|@|#/i;

export const companyEnding = /\b(ltd|limited|pvt|llp|inc|llc|gmbh|plc)\b\.?,?$/i;

/** Who bought it stands below these, not who sold it. */
export const buyerWords =
  /\b(bill(ed|ing)?( to| address)|ship(ped|ping)?( to| address)|sold to|invoice to|deliver(y|ed)? (to|address)|buyer|customer|consignee|insured|policy ?holder|nominee)\b/i;

/** Beside a seller without a colon, it is about the seller, but not the name. */
export const sellerDetails = /^(gst(in)?|pan|cin|address|phone|mobile|tel|e-?mail|id|code|details?|information)\b/i;
