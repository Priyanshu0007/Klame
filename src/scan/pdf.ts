/** A4 in points: the width of an upright page, and of one lying on its side. */
const UPRIGHT = 595;
const SIDEWAYS = 842;

/**
 * Writes a PDF with one JPEG on each page. The pictures go in as they are, so nothing is lost and
 * the file is no larger than they are together. The system PDF writers would not do that on Android.
 */
export async function writePdf(
  images: (() => Promise<Uint8Array>)[],
  write: (bytes: Uint8Array) => Promise<void>
) {
  const offsets: number[] = [];
  let position = 0;
  const put = async (content: string | Uint8Array) => {
    const bytes = typeof content === 'string' ? ascii(content) : content;
    position += bytes.length;
    await write(bytes);
  };
  const begin = async (id: number, content: string) => {
    offsets[id] = position;
    await put(`${id} 0 obj\n${content}`);
  };

  // Objects 1 and 2 are the document and its list of pages. Then each page has three.
  const pageId = (index: number) => 3 + index * 3;
  const count = 2 + images.length * 3;

  // The second line has bytes above 127, which tells other programs that this is not plain text.
  await put('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  await begin(1, '<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const kids = images.map((_, index) => `${pageId(index)} 0 R`).join(' ');
  await begin(2, `<< /Type /Pages /Kids [${kids}] /Count ${images.length} >>\nendobj\n`);

  for (const [index, read] of images.entries()) {
    const image = await read();
    const { width, height, colors } = readJpeg(image);
    const pageWidth = width > height ? SIDEWAYS : UPRIGHT;
    const pageHeight = Number(((pageWidth * height) / width).toFixed(2));
    const page = pageId(index);
    const drawing = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /P Do Q`;

    await begin(
      page,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
        `/Resources << /XObject << /P ${page + 2} 0 R >> >> /Contents ${page + 1} 0 R >>\nendobj\n`
    );
    await begin(page + 1, `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream\nendobj\n`);
    await begin(
      page + 2,
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace ${colors === 1 ? '/DeviceGray' : '/DeviceRGB'} ` +
        `/BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`
    );
    await put(image);
    await put('\nendstream\nendobj\n');
  }

  const table = position;
  const rows = offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`);
  await put(
    `xref\n0 ${count + 1}\n0000000000 65535 f \n${rows.join('')}` +
      `trailer\n<< /Size ${count + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`
  );
}

const ascii = (text: string) => Uint8Array.from(text, (character) => character.charCodeAt(0));

/** Reads the size and the number of colours from a JPEG's own header. */
function readJpeg(bytes: Uint8Array) {
  const word = (at: number) => (bytes[at] << 8) | bytes[at + 1];
  let at = word(0) === 0xffd8 ? 2 : bytes.length;
  while (at + 9 < bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    // C0 to CF describe the picture, apart from three that hold tables.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: word(at + 5), width: word(at + 7), colors: bytes[at + 9] };
    }
    at += 2 + word(at + 2);
  }
  throw new Error('This is not a JPEG picture');
}
