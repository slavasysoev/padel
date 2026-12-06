/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { packSheet } from '../gfx/spriteSheet.js';
import { crowdSheetSprites } from './stands.js';

const assets = new URL('../../assets/', import.meta.url);

/** RGBA bytes of a PNG as scripts/sprites.mjs writes it: 8-bit RGBA, rows unfiltered. */
function pngBytes(png: Buffer, width: number, height: number): Buffer {
  const data: Buffer[] = [];
  // Chunks follow the 8-byte signature: length, type, data, CRC.
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset);
    if (png.toString('ascii', offset + 4, offset + 8) === 'IDAT') {
      data.push(png.subarray(offset + 8, offset + 8 + length));
    }
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const rowBytes = width * 4;
  const bytes = Buffer.alloc(rowBytes * height);
  for (let y = 0; y < height; y++) {
    expect(raw[y * (rowBytes + 1)]).toBe(0);
    bytes.set(raw.subarray(y * (rowBytes + 1) + 1, (y + 1) * (rowBytes + 1)), y * rowBytes);
  }
  return bytes;
}

describe('crowd sprite sheet', () => {
  it('is what the code bakes: after changing how the crowd looks, run npm run sprites', () => {
    const { index, bytes } = packSheet(crowdSheetSprites());
    expect(JSON.parse(readFileSync(new URL('crowd.json', assets), 'utf8'))).toEqual(index);
    const png = readFileSync(new URL('crowd.png', assets));
    // Compared at once: a failing deep comparison of millions of bytes takes long to report.
    const baked = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(pngBytes(png, index.width, index.height).equals(baked)).toBe(true);
  });
});
