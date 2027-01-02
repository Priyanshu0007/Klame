import { Directory, File, Paths } from 'expo-file-system';

import type { PickedFile } from './import-documents';

/** One page, an invoice with a warranty. The numbers near its end are places in this text. */
const pdf = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 203 >>
stream
BT
/F 32 Tf 72 740 Td (Sample invoice) Tj
/F 16 Tf 0 -60 Td (Sold by: Sample Store) Tj
0 -30 Td (Invoice date: 12 March 2026) Tj
0 -30 Td (Grand total: Rs 54,990.00) Tj
0 -30 Td (Warranty: 2 years) Tj
ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000240 00000 n 
0000000494 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
564
%%EOF
`;

/**
 * Takes the place of `open-picker.ts` in the builds that Maestro tests, as it cannot use the file
 * picker of the system. See `metro.config.js`. A new copy each time, because importing moves it.
 */
export async function openPicker(): Promise<PickedFile[]> {
  const folder = new Directory(Paths.cache, 'DocumentPicker');
  folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, 'sample.pdf');
  file.write(pdf);
  return [{ uri: file.uri, name: 'Sample invoice.pdf', mimeType: 'application/pdf' }];
}
