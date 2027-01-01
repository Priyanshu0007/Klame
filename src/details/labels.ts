import type { LineKey, PaperKind } from './types';

/**
 * In lower case. What only one kind of paper has in its headings counts for more than what others can
 * mention too.
 */
export const kindWords: Record<Exclude<PaperKind, 'other'>, { clear: string[]; common: string[] }> = {
  purchase: {
    clear: ['sold by', 'tax invoice', 'retail invoice', 'invoice no', 'invoice number', 'invoice date', 'cash memo', 'warranty card'],
    common: [
      'invoice', 'order id', 'order no', 'order number', 'warranty', 'serial no', 'serial number', 'imei',
      'model no', 'qty', 'quantity', 'mrp', 'hsn', 'receipt', 'subtotal', 'grand total', 'gstin',
    ],
  },
  bill: {
    clear: [
      'electricity bill', 'water bill', 'gas bill', 'telephone bill', 'bill no', 'bill number', 'bill date',
      'billing period', 'units consumed', 'consumer no', 'previous balance', 'current charges',
    ],
    common: ['bill', 'due date', 'meter', 'account number', 'tariff', 'usage', 'amount payable', 'amount due'],
  },
  insurance: {
    clear: [
      'policy no', 'policy number', 'policy schedule', 'sum insured', 'policyholder', 'policy holder',
      'period of insurance', 'certificate of insurance',
    ],
    common: ['premium', 'nominee', 'insurer', 'insured', 'policy', 'cover'],
  },
  service: {
    clear: ['job card', 'job sheet', 'service report', 'service invoice'],
    common: ['labour', 'labor', 'service charge', 'repair', 'spare parts', 'technician', 'guarantee on work'],
  },
  government: {
    clear: [
      'government of', 'govt of', 'govt. of', 'ministry of', 'republic of india', 'the gazette of india',
      'income tax department', 'municipal corporation', 'election commission', 'passport', 'driving licence',
      'driving license', 'birth certificate', 'certificate of registration', 'registration certificate',
      'certified that', 'this is to certify', 'hereby certified', 'licence no', 'license no', 'certificate no',
    ],
    common: [
      'certificate', 'licence', 'license', 'permit', 'notification', 'department', 'directorate', 'registrar',
      'commissioner', 'authority', 'valid upto', 'valid until', 'valid till', 'rules', 'act',
    ],
  },
  assignment: {
    clear: [
      'assignment', 'assignments', 'problem set', 'homework', 'worksheet', 'coursework', 'maximum marks', 'max marks',
      'total marks', 'answer all',
    ],
    common: [
      'course code', 'course', 'submission', 'submitted by', 'submitted to', 'roll no', 'semester', 'programme',
      'student', 'university', 'college', 'school', 'due date', 'question', 'questions',
    ],
  },
  book: {
    clear: [
      'isbn', 'all rights reserved', 'first published', 'first edition', 'translated by', 'illustrated by',
      'illustrations by', 'introduction by', 'preface by', 'foreword by', 'with introductions', 'a novel',
    ],
    common: [
      'by', 'publisher', 'publishers', 'published by', 'press', 'edition', 'reprinted', 'printed in', 'author',
      'edited by', 'illustrations', 'and co', 'london', 'new york', 'volume', 'copyright', 'penguin', 'macmillan',
    ],
  },
  newspaper: {
    clear: ['issue dated', 'city edition', 'late city', 'rni no', 'rni', 'daily newspaper'],
    common: ['vol', 'issue', 'edition', 'editor', 'estd', 'price', 'pages', 'daily', 'weekly', 'correspondent', 'reporter', 'pti', 'reuters'],
  },
};

/** Earlier ones say it more clearly, and win. */
export const labelWords: Record<LineKey, string[]> = {
  title: [],
  author: [],
  from: ['sold by', 'seller name', 'insurer name', 'seller', 'insurer', 'issued by', 'billed by'],
  number: [
    'policy number', 'policy no', 'policy #', 'licence no', 'licence number', 'license no', 'license number',
    'certificate no', 'certificate number', 'registration no', 'registration number', 'passport no',
    'application id', 'application no', 'file no', 'course code', 'subject code', 'assignment code',
  ],
  date: [
    'invoice date', 'bill date', 'purchase date', 'date of purchase', 'order date', 'date of issue',
    'issue date', 'issued on', 'receipt date', 'date of invoice', 'service date', 'dated', 'date',
  ],
  due: ['last date of submission', 'date of submission', 'submission date', 'submit by', 'last date', 'due date', 'payment due', 'pay by', 'due on', 'due by'],
  start: ['period from', 'valid from', 'start date', 'effective from', 'effective date', 'commencement'],
  total: [
    'grand total', 'invoice total', 'order total', 'total amount payable', 'amount payable', 'net payable',
    'total payable', 'total amount', 'total', 'total amount due', 'total due', 'amount due', 'net amount',
    'net total', 'amount paid',
  ],
  length: ['warranty', 'guarantee', 'guaranteed', 'warranted'],
  end: [
    'valid until', 'valid till', 'valid upto', 'valid up to', 'warranty expires', 'warranty ends',
    'warranty until', 'date of expiry', 'expiry date', 'valid to', 'expires on', 'end date',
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
  /\b(invoice|bill|receipt|memo|policy|schedule|statement|estimate|quotation|original|duplicate|copy|page|welcome|thank|customer|ship|deliver(y|ed)?|order|date|dated|no|number|phone|mobile|tel|e-?mail|gst(in)?|vat|pan|cin|total|amount|warranty|guarantee|certificate|job|card|service report|road|street|floor|nagar|sector|dear|paid|cash|item|description|shipped|terms|mode|payment|annexure|supply|transaction|voucher)\b|www\.|@|#/i;

export const companyEnding = /\b(ltd|limited|pvt|llp|inc|llc|gmbh|plc)\b\.?,?$/i;

/** Who bought it stands below these, not who sold it. */
export const buyerWords =
  /\b(bill(ed|ing)?( to| address)|ship(ped|ping)?( to| address)|sold to|invoice to|deliver(y|ed)? (to|address)|buyer|customer|consignee|insured|policy ?holder|nominee)\b/i;

/** Beside a seller without a colon, it is about the seller, but not the name. */
export const sellerDetails = /^(gst(in)?|pan|cin|address|phone|mobile|tel|e-?mail|id|code|details?|information|tax|invoice)\b/i;

/** Which numbers belong to which kind of paper. */
export const numberWords: Partial<Record<PaperKind, RegExp>> = {
  insurance: /^policy/,
  government: /^(licen[cs]e|certificate|registration|passport|application|file)/,
  assignment: /^(course|subject|assignment)/,
};

/** What a government document calls itself. */
export const documentWords =
  /\b(certificate|licen[cs]e|permit|passport|notification|notice|circular|order|permission|clearance|gazette|challan|(identity|ration|aadhaar|voter|pan) card)\b/i;

export const officeWords =
  /\b(government|govt|ministry|department|directorate|municipal|corporation|commission|authority|board|registrar|office of|republic|council)\b/i;

export const schoolWords = /\b(university|college|institute|school|academy|vidyalaya)\b/i;

export const companyWords = /\b(and co|limited|ltd|inc)\b|& (co|sons?)\b/i;
export const publisherWords = /\b(press|publish(ers?|ing)|publications?|books|house)\b/i;

const newspaperWords = [
  'Times', 'Herald', 'Express', 'Tribune', 'Chronicle', 'Gazette', 'Telegraph', 'Guardian', 'Post', 'Mail',
  'Observer', 'Standard', 'Mirror', 'Journal', 'Bulletin', 'Dispatch', 'Sentinel',
];
const eitherCase = (words: string[]) => words.flatMap((word) => [word, word.toUpperCase()]).join('|');

/** "Behar Herald" or "The Times of India". */
export const newspaperName = new RegExp(
  `(?<!\\p{L})(?:(?:The|THE)\\s+)?(?:(?:\\p{Lu}[\\p{L}']+\\s+){1,3}(?:${eitherCase(newspaperWords)})|(?:Times|TIMES)\\s+(?:of|OF)\\s+\\p{Lu}\\p{L}+|(?:The|THE)\\s+(?:Hindu|HINDU))(?!\\p{L})`,
  'u'
);

/** Stands large on a paper, but is no title. */
export const noTitle =
  /^\W*date\b|^\W*(assignments?|by|page|contents|dear|to|from|date|copy|original|duplicate|confidential|welcome|the people['’]s|university|preface|introduction|index|foreword|books?)\W*$|www\.|@|\b(issued|published|reprinted|compulsory|school of|university|college|institute)\b/i;
