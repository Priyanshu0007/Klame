import { shareName } from './share-name';

test.each([
  ['Home policy', 'files/a1.pdf', 'Home policy.pdf'],
  ['Bill 12/2026: final?', 'files/a1.jpg', 'Bill 12-2026- final-.jpg'],
  ['  ', 'files/a1.pdf', 'Document.pdf'],
  ['...', 'files/a1.pdf', 'Document.pdf'],
])('%s is shared as %s -> %s', (name, file, expected) => {
  expect(shareName(name, file)).toBe(expected);
});

test('very long names stay within what file systems allow', () => {
  const name = shareName('é'.repeat(300), 'files/a1.pdf');
  expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(255);
  expect(name.endsWith('.pdf')).toBe(true);
});
