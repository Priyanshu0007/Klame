/** The start of a JPEG as far as its size and colours, which is all a PDF needs to know. */
export function jpeg(width: number, height: number, colors = 3) {
  const size = [height >> 8, height & 255, width >> 8, width & 255];
  const header = [0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2];
  const frame = [0xff, 0xc0, 0, 8 + colors * 3, 8, ...size, colors, ...Array(colors * 3).fill(1)];
  return new Uint8Array([...header, ...frame, 0xff, 0xda, 0, 2, 7, 7, 7, 0xff, 0xd9]);
}
