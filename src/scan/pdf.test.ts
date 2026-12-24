import { writePdf } from './pdf';

/** The start of a JPEG as far as its size and colours, which is all a PDF needs to know. */
function jpeg(width: number, height: number, colors = 3) {
  const size = [height >> 8, height & 255, width >> 8, width & 255];
  const header = [0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2];
  const frame = [0xff, 0xc0, 0, 8 + colors * 3, 8, ...size, colors, ...Array(colors * 3).fill(1)];
  return new Uint8Array([...header, ...frame, 0xff, 0xda, 0, 2, 7, 7, 7, 0xff, 0xd9]);
}

async function pdf(...images: Uint8Array[]) {
  const written: number[] = [];
  await writePdf(
    images.map((image) => async () => image),
    async (bytes) => {
      written.push(...bytes);
    }
  );
  return String.fromCharCode(...written);
}

test('every object is where the table says it is', async () => {
  const text = await pdf(jpeg(1700, 2400), jpeg(2400, 1700));
  expect(text.startsWith('%PDF-1.4')).toBe(true);
  expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
  const table = Number(text.match(/startxref\n(\d+)/)![1]);
  expect(text.slice(table, table + 4)).toBe('xref');
  const offsets = [...text.slice(table).matchAll(/^(\d{10}) 00000 n $/gm)].map((match) => Number(match[1]));
  expect(offsets).toHaveLength(2 + 2 * 3);
  offsets.forEach((offset, index) => {
    expect(text.slice(offset).startsWith(`${index + 1} 0 obj`)).toBe(true);
  });
  expect(text).toContain(`/Size ${offsets.length + 1}`);
});

test('there is a page for every picture, in order', async () => {
  const text = await pdf(jpeg(1700, 2400), jpeg(2400, 1700), jpeg(1000, 1000));
  expect(text).toContain('/Count 3');
  expect([...text.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map((m) => [Number(m[1]), Number(m[2])])).toEqual([
    [595, 840],
    [842, 596.42],
    [595, 595],
  ]);
});

test('the pictures are kept as they are', async () => {
  const image = jpeg(1700, 2400);
  const text = await pdf(image);
  expect(text).toContain(String.fromCharCode(...image));
  expect(text).toContain('/Filter /DCTDecode');
  expect(text).toContain(`/Length ${image.length}`);
  expect(text).toContain('/Width 1700 /Height 2400');
});

test('colour and grey pictures are named as such', async () => {
  expect(await pdf(jpeg(10, 10, 3))).toContain('/ColorSpace /DeviceRGB');
  expect(await pdf(jpeg(10, 10, 1))).toContain('/ColorSpace /DeviceGray');
});

test('pictures are read one at a time, so a long scan never fills the memory', async () => {
  let open = 0;
  let most = 0;
  const image = async () => {
    most = Math.max(most, ++open);
    return jpeg(10, 10);
  };
  let data = 0;
  await writePdf([image, image, image], async (bytes) => {
    if (bytes[0] === 0xff && bytes[1] === 0xd8) {
      data += 1;
      open -= 1;
    }
  });
  expect(data).toBe(3);
  expect(most).toBe(1);
});

test('something that is not a JPEG is refused', async () => {
  await expect(pdf(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow('not a JPEG');
  await expect(pdf(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).rejects.toThrow('not a JPEG');
});
