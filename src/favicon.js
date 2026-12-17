/**
 * Zero-dependency 16x16 32-bit RGBA ICO & crisp SVG favicon generator.
 * Eliminates x402scan missing-favicon audit warnings with real binary ICO bytes.
 */

export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0052FF"/>
      <stop offset="100%" stop-color="#1E3A8A"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="60" height="60" rx="14" fill="url(#bg)"/>
  <path d="M36 12L18 36h13l-3 16 18-24H33l3-16z" fill="#FFFFFF"/>
</svg>`;

/**
 * Generates a valid binary 16x16 32-bit RGBA Windows ICO file (1,150 bytes).
 * Renders a Base-blue (#0052FF) rounded badge with a crisp white lightning bolt.
 */
export function buildFaviconIco() {
  const width = 16;
  const height = 16;
  const headerSize = 6;
  const entrySize = 16;
  const bmpHeaderSize = 40;
  const xorSize = width * height * 4; // 1024 bytes (BGRA)
  const andRowBytes = Math.ceil(width / 32) * 4; // 4 bytes per row
  const andSize = andRowBytes * height; // 64 bytes
  const imageSize = bmpHeaderSize + xorSize + andSize;
  const totalSize = headerSize + entrySize + imageSize;

  const buf = new Uint8Array(totalSize);
  const view = new DataView(buf.buffer);

  // ICONDIR (6 bytes)
  view.setUint16(0, 0, true); // Reserved = 0
  view.setUint16(2, 1, true); // Type = 1 (ICO)
  view.setUint16(4, 1, true); // Count = 1 image

  // ICONDIRENTRY (16 bytes)
  buf[6] = width;
  buf[7] = height;
  buf[8] = 0; // Color count
  buf[9] = 0; // Reserved
  view.setUint16(10, 1, true); // Color planes
  view.setUint16(12, 32, true); // Bits per pixel
  view.setUint32(14, imageSize, true); // Bytes in resource
  view.setUint32(18, headerSize + entrySize, true); // Offset to BMP data

  // BITMAPINFOHEADER (40 bytes)
  const bmpOffset = headerSize + entrySize;
  view.setUint32(bmpOffset + 0, bmpHeaderSize, true);
  view.setInt32(bmpOffset + 4, width, true);
  view.setInt32(bmpOffset + 8, height * 2, true); // Height * 2 (XOR + AND)
  view.setUint16(bmpOffset + 12, 1, true); // Planes
  view.setUint16(bmpOffset + 14, 32, true); // BitCount
  view.setUint32(bmpOffset + 16, 0, true); // Compression = BI_RGB
  view.setUint32(bmpOffset + 20, xorSize + andSize, true); // SizeImage

  // 16x16 pixel map: '.' transparent, 'B' Base blue, 'D' deep blue border, 'W' white bolt
  const art = [
    '..DDDDDDDDDDDD..',
    '.DBBBBBBBBBBBBD.',
    'DBBBBBBBBBBBBBBD',
    'DBBBBBBBWWBBBBBD',
    'DBBBBBBWWBBBBBBD',
    'DBBBBBWWBBBBBBBD',
    'DBBBBWWBBBBBBBBD',
    'DBBBWWWWWWWWWBB.',
    'DBBBBBBBBWWBBBBD',
    'DBBBBBBBWWBBBBBD',
    'DBBBBBBWWBBBBBBD',
    'DBBBBBWWBBBBBBBD',
    'DBBBBWWBBBBBBBBD',
    'DBBBBBBBBBBBBBBD',
    '.DBBBBBBBBBBBBD.',
    '..DDDDDDDDDDDD..',
  ];

  // Fix row 7 right border for symmetry
  art[7] = 'DBBBWWWWWWWWWBD.';
  art[7] = 'DBBBWWWWWWWWBBBD';

  const xorOffset = bmpOffset + bmpHeaderSize;
  for (let y = 0; y < height; y++) {
    // BMP stores rows bottom-to-top
    const srcRow = art[height - 1 - y];
    for (let x = 0; x < width; x++) {
      const ch = srcRow[x];
      const pxOffset = xorOffset + (y * width + x) * 4;
      if (ch === 'B') {
        // #0052FF -> BGRA
        buf[pxOffset + 0] = 0xff;
        buf[pxOffset + 1] = 0x52;
        buf[pxOffset + 2] = 0x00;
        buf[pxOffset + 3] = 0xff;
      } else if (ch === 'D') {
        // #1E3A8A -> BGRA
        buf[pxOffset + 0] = 0x8a;
        buf[pxOffset + 1] = 0x3a;
        buf[pxOffset + 2] = 0x1e;
        buf[pxOffset + 3] = 0xff;
      } else if (ch === 'W') {
        // #FFFFFF -> BGRA
        buf[pxOffset + 0] = 0xff;
        buf[pxOffset + 1] = 0xff;
        buf[pxOffset + 2] = 0xff;
        buf[pxOffset + 3] = 0xff;
      } else {
        buf[pxOffset + 0] = 0x00;
        buf[pxOffset + 1] = 0x00;
        buf[pxOffset + 2] = 0x00;
        buf[pxOffset + 3] = 0x00;
      }
    }
  }

  return buf;
}

let cachedIco = null;
export function getFaviconIcoBytes() {
  if (!cachedIco) {
    cachedIco = buildFaviconIco();
  }
  return cachedIco;
}
