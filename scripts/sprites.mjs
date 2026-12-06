// Bakes the sprite sheets: the spectators' and the umpire's sprites into assets/crowd.png and its
// index assets/crowd.json. Run by `npm run sprites` (builds first) after changing how the crowd
// looks: a test fails while the committed sheet is not what the code would bake.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const { crowdSheetSprites } = await import('../dist/render/stands.js');
const { packSheet } = await import('../dist/gfx/spriteSheet.js');

const assets = resolve(import.meta.dirname, '../assets');
const { index, bytes } = packSheet(crowdSheetSprites());
mkdirSync(assets, { recursive: true });
writeFileSync(join(assets, 'crowd.png'), encodePng(index.width, index.height, bytes));
writeFileSync(join(assets, 'crowd.json'), `${JSON.stringify(index, null, 2)}\n`);
console.log(
  `assets/crowd.png: ${Object.keys(index.sprites).length} sprites, ${index.width}×${index.height}`,
);

/** A PNG of RGBA bytes, 8 bits a channel, rows unfiltered. */
function encodePng(width, height, rgba) {
  const rowBytes = width * 4;
  const raw = Buffer.alloc((rowBytes + 1) * height);
  for (let y = 0; y < height; y++) {
    // Each row starts with its filter type: 0, none.
    raw.set(rgba.subarray(y * rowBytes, (y + 1) * rowBytes), y * (rowBytes + 1) + 1);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  // Bit depth 8, color type 6 (RGBA), default compression, filtering and no interlace.
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
}
