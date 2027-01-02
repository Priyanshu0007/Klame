import type { TextLine } from 'text-reader';

import { readDetails } from './read-details';
import { paper } from './test-paper';

const read = (lines: TextLine[], today = '2027-01-01') =>
  readDetails([lines], { today, monthFirst: false, rupees: 'maybe' });

/** Lines below each other, in the middle of the page, each as high as it says. */
const page = (...lines: [text: string, height: number, y?: number][]) => {
  let y = 0.08;
  return lines.map(([text, height, at]): TextLine => {
    y = at ?? y;
    const line = { text, x: 0.2, y, width: 0.6, height, confidence: 1 };
    y += height * 2;
    return line;
  });
};

describe('a government document', () => {
  const certificate = `
GOVERNMENT OF NATIONAL CAPITAL TERRITORY OF DELHI
HEADQUARTERS: DELHI FIRE SERVICE: NEW DELHI - 110001
Application ID. 52026000012345          Dated: 10-04-2026
FIRE SAFETY CERTIFICATE
Certified that the college has complied with the fire prevention and fire
safety requirements, verified on 02/04/2026, and is fit for occupancy with effect from 10-04-2026
for a period of Three Years in accordance with Rule 36 unless renewed under Rule 37.
Issued on 10-04-2026 at New Delhi by:`;

  test('says what it is, who issued it and how long it is valid', () => {
    expect(read(paper(certificate))).toEqual({
      kind: 'government',
      lines: {
        title: { value: 'Fire Safety Certificate', sure: true },
        from: { value: 'Government of National Capital Territory of Delhi', sure: true },
        number: { value: '52026000012345', sure: true },
        date: { value: '2026-04-10', sure: true },
        length: { value: 'P3Y', sure: true },
      },
    });
  });

  test('a stated last day is taken over', () => {
    const text = 'Government of Delhi\nTRADE LICENCE\nLicence No: 448812\nDate of issue: 1 Apr 2026\nValid upto: 31 Mar 2027';
    expect(read(paper(text)).lines).toMatchObject({
      title: { value: 'Trade Licence', sure: true },
      number: { value: '448812', sure: true },
      end: { value: '2027-03-31', sure: true },
    });
  });

  test('without a period there is none', () => {
    const { kind, lines } = read(paper('Government of Tripura\nNOTIFICATION\nDated: 17/01/2024\nThe rules are amended.'));
    expect(kind).toBe('government');
    expect(lines.length).toBeUndefined();
    expect(lines.end).toBeUndefined();
  });
});

test('a government number that is only called "No" counts, as long as it begins its line', () => {
  const text = 'Government of Tripura\nNo: FSC/2023/00012          Dated: 17/01/2024\nFIRE SAFETY CERTIFICATE\nPlot No. 975';
  expect(read(paper(text)).lines.number).toEqual({ value: 'FSC/2023/00012', sure: false });
});

describe('an assignment', () => {
  test('a full page of questions has no title, although readers measure some lines as larger', () => {
    const questions = Array.from({ length: 40 }, (_, i): [string, number] => [
      i === 7 ? 'All the questions are compulsory and carry marks' : 'Explain the role of the press in a democracy',
      i === 7 ? 0.012 : 0.009,
    ]);
    const { kind, lines } = read(page(['Assignment 2, Course Code: MME-301', 0.009], ...questions));
    expect(kind).toBe('assignment');
    expect(lines.title).toBeUndefined();
  });

  test('the university counts more than one of its schools, and a logo is no name', () => {
    const lines = page(
      ['ASSIGNMENTS', 0.02],
      ["THE PEOPLE'S", 0.013],
      ['UNIVERSITY', 0.013],
      ['SCHOOL OF JOURNALISM', 0.016],
      ['INDIRA GANDHI NATIONAL OPEN UNIVERSITY', 0.015]
    );
    expect(read(lines).lines.from).toEqual({ value: 'Indira Gandhi National Open University', sure: true });
  });

  test('has a title, a school, a course and a day when it is due', () => {
    const lines = page(
      ['Post Graduate Diploma in Maternal', 0.026],
      ['and Child Health', 0.026],
      ['ASSIGNMENTS', 0.02],
      ['Course Code: MME-301', 0.013],
      ['Last Date of Submission: October 31, 2026', 0.013],
      ['Indira Gandhi National Open University', 0.013]
    );
    expect(read(lines)).toEqual({
      kind: 'assignment',
      lines: {
        title: { value: 'Post Graduate Diploma in Maternal and Child Health', sure: true },
        from: { value: 'Indira Gandhi National Open University', sure: true },
        number: { value: 'MME-301', sure: false },
        due: { value: '2026-10-31', sure: true },
      },
    });
  });

  test('a day in a column of its own counts, when all are the same', () => {
    const text = `
Assignments of the course
Last Date of Submission *     Course Code
October 31, 2026              MME-301
Maximum marks 30`;
    expect(read(paper(text)).lines.due).toEqual({ value: '2026-10-31', sure: true });
  });

  test('marks and premiums in the questions are no amounts', () => {
    const text = 'Assignment 2\nTotal marks: 100.00\nQ1. The premium is Rs 500.00 and the warranty is 2 years. Find the total.';
    const { kind, lines } = read(paper(text));
    expect(kind).toBe('assignment');
    expect(lines.total).toBeUndefined();
    expect(lines.length).toBeUndefined();
  });
});

describe('a title page', () => {
  const school = (...head: TextLine[]) => [
    ...head,
    ...page(['ASSIGNMENTS', 0.025, 0.39], ['2026', 0.024, 0.43], ['MME/AS 1-9', 0.013, 0.46]),
    ...page(['School of Health Sciences', 0.016, 0.73], ['Open University', 0.018, 0.75], ['New Delhi-110 068', 0.019, 0.77], ['2026', 0.013, 0.8]),
  ];

  test('a title goes on when its second line is a little higher, as with a "g" or a bracket in it', () => {
    const lines = school(...page(['Post Graduate Diploma in Maternal', 0.025, 0.108], ['and Child Health (PGDMCH)', 0.028, 0.135]));
    expect(read(lines).lines.title?.value).toBe('Post Graduate Diploma in Maternal and Child Health (PGDMCH)');
  });

  test('a word that is printed sideways is no title, although it is the highest', () => {
    const sideways: TextLine = { text: 'IGN O U', x: 0.05, y: 0.1, width: 0.08, height: 0.3, confidence: 1 };
    const lines = school(sideways, ...page(['Diploma in Maternal Health', 0.03, 0.108]));
    expect(read(lines).lines.title).toEqual({ value: 'Diploma in Maternal Health', sure: true });
  });

  test('a word that is printed sideways does not make the rest look small', () => {
    const logo: TextLine = { text: 'IGN O U', x: 0.09, y: 0.418, width: 0.109, height: 0.407, confidence: 0.43 };
    const lines = [
      logo,
      ...page(['Post Graduate Diploma in Maternal', 0.022, 0.107], ['and Child Health (PGDMCH)', 0.025, 0.135]),
      ...page(['ASSIGNMENTS', 0.022, 0.392], ['2026', 0.021, 0.432], ['MME/AS 1-9', 0.011, 0.461]),
      ...page(['School of Health Sciences', 0.015, 0.73], ['Open University', 0.015, 0.75], ['New Delhi-110 068', 0.015, 0.77], ['2026', 0.013, 0.79]),
    ];
    expect(read(lines).lines.title).toEqual({
      value: 'Post Graduate Diploma in Maternal and Child Health (PGDMCH)',
      sure: true,
    });
  });
});

describe('a book', () => {
  test('has a title, an author and a publisher', () => {
    const lines = page(
      ['GITANJALI', 0.055],
      ['(SONG OFFERINGS)', 0.023],
      ['BY', 0.016],
      ['RABINDRANATH TAGORE', 0.023],
      ['A COLLECTION OF PROSE TRANSLATIONS', 0.017],
      ['WITH AN INTRODUCTION BY', 0.013],
      ['W. B. YEATS', 0.022],
      ['MACMILLAN AND CO., LIMITED', 0.025, 0.76],
      ["ST. MARTIN'S STREET, LONDON", 0.023],
      ['1919', 0.021]
    );
    expect(read(lines)).toEqual({
      kind: 'book',
      lines: {
        title: { value: 'Gitanjali', sure: true },
        author: { value: 'Rabindranath Tagore', sure: true },
        from: { value: 'Macmillan and Co., Limited', sure: true },
      },
    });
  });

  test('a title that hardly stands out has to be checked', () => {
    const lines = page(
      ['THE HARVARD CLASSICS', 0.015],
      ['THE ORIGIN OF SPECIES', 0.019],
      ['BY', 0.016],
      ['CHARLES DARWIN', 0.016],
      ['WITH INTRODUCTIONS, NOTES AND ILLUSTRATIONS', 0.016],
      ['P F COLLIER & SON', 0.013, 0.81],
      ['NEW YORK', 0.013]
    );
    expect(read(lines)).toMatchObject({
      kind: 'book',
      lines: { title: { value: 'The Origin of Species', sure: false }, author: { value: 'Charles Darwin' } },
    });
  });
});

test('a title of which a large part may be missing has to be checked', () => {
  const lines = page(['PRIDE', 0.108], ['PREJUDICE', 0.061], ['by Jane Austen', 0.03], ['First edition', 0.02]);
  expect(read(lines).lines).toMatchObject({
    title: { value: 'Pride', sure: false },
    author: { value: 'Jane Austen', sure: true },
  });
});

test('a page inside a book is no title page', () => {
  const inside = Array.from({ length: 34 }, (_, i): [string, number] => [
    i % 2 ? 'reprinted by the author in London, and in this volume' : 'The press took no notice of the first edition.',
    i === 5 ? 0.014 : 0.01,
  ]);
  expect(read(page(...inside))).toEqual({ kind: 'other', lines: {} });
});

describe('a newspaper', () => {
  const article = Array.from({ length: 130 }, (_, i): TextLine => ({
    text: i === 60 ? 'do justice to the readers of Behar Herald. Hence, we' : 'the total premium was paid within 2 years of warranty',
    x: [0.03, 0.35, 0.67][i % 3],
    y: 0.2 + Math.floor(i / 3) * 0.017,
    width: 0.3,
    height: 0.011,
    confidence: 1,
  }));

  test('has a name and a day, and nothing from its articles', () => {
    const head = page(['BshasNzrald', 0.06, 0.03], ['NEW SERIES VOL.- V, Issue Dated 15th Oct. 2019, PATNA', 0.012, 0.14]);
    expect(read([...head, ...article])).toEqual({
      kind: 'newspaper',
      lines: { from: { value: 'Behar Herald', sure: false }, date: { value: '2019-10-15', sure: true } },
    });
  });

  test('the name it uses most is its own, as its articles name others', () => {
    const head = page(['BshasNzrald', 0.06, 0.03], ['NEW SERIES VOL.- V, PATNA', 0.012, 0.14]);
    const others = ['quoted in the Economic Times', 'Contacts for Behar Herald at:', 'BIHAR UNIT: BEHAR HERALD'];
    const last = article.slice(0, 3).map((line, i) => ({ ...line, text: others[i] }));
    const first = article.map((line, i) => (i === 3 ? { ...line, text: 'The Economic Times said' } : i === 60 ? { ...line, text: 'nothing' } : line));
    const today = { today: '2027-01-01', monthFirst: false, rupees: 'maybe' } as const;
    expect(readDetails([[...head, ...first], [...last, { ...last[1], y: 0.5 }]], today).lines.from).toEqual({
      value: 'Behar Herald',
      sure: false,
    });
  });

  test('a name that can be read at the top is sure', () => {
    const head = page(['THE PATNA TIMES', 0.06, 0.03], ['Vol. 12, City edition, Monday, 4 January 2027, Price ₹5.00', 0.012, 0.14]);
    expect(read([...head, ...article]).lines).toEqual({
      from: { value: 'The Patna Times', sure: true },
      date: { value: '2027-01-04', sure: true },
    });
  });
});

describe('anything else', () => {
  test('has the title that stands out, and its date', () => {
    const lines = page(['Minutes of the Annual Meeting', 0.03], ['12 March 2026', 0.013], ['All members were there.', 0.013], ['We ate cake.', 0.013]);
    expect(read(lines)).toEqual({
      kind: 'other',
      lines: { title: { value: 'Minutes of the Annual Meeting', sure: true }, date: { value: '2026-03-12', sure: false } },
    });
  });

  test('has no title when nothing stands out', () => {
    expect(read(page(['Dear all,', 0.013], ['the meeting is moved.', 0.013], ['Regards', 0.013])).lines).toEqual({});
  });

  test('one word that invoices have does not make it one', () => {
    expect(read(page(['Our warranty was discussed.', 0.013], ['Nothing else.', 0.013])).kind).toBe('other');
    expect(read(page(['The meter of this poem', 0.013])).kind).toBe('other');
  });
});

describe('words that other papers have too', () => {
  test('a letter from a college is no assignment', () => {
    const text = 'College of Engineering\nAffiliated to the University\nNumber of computers for student usage\nAcademic year 2022-23';
    expect(read(paper(text)).kind).toBe('other');
  });

  test('the terms of an order are no government document', () => {
    const text = `Information that belongs to licensers and the authority shall be returned
Order or upon Buyer's written demand.
The rules of this act apply, with any permit or license that is needed.`;
    expect(read(paper(text)).kind).toBe('other');
  });

  test('a sentence that has the word "order" in it is no title', () => {
    const text = "Government of Delhi\nOrder or upon the written demand\nTRADE LICENCE\nLicence No: 448812";
    expect(read(paper(text)).lines.title).toEqual({ value: 'Trade Licence', sure: true });
  });

  test.each(['Date Date 23.Q3.2026', 'T6-17|0x 152,000/la', 'October (three times), November (twice), and December'])(
    '"%s" is no title',
    (text) => {
      expect(read(page([text, 0.05], ['Something was written here', 0.01, 0.3], ['and here', 0.01, 0.4])).lines.title).toBeUndefined();
    }
  );

  test('a title can have a number in it', () => {
    const { lines } = read(page(['Class 10 Mathematics', 0.05], ['Notes of the first term', 0.01, 0.3], ['and more', 0.01, 0.4]));
    expect(lines.title).toEqual({ value: 'Class 10 Mathematics', sure: true });
  });
});
