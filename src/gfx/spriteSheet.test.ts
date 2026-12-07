import { describe, expect, it } from 'vitest';
import { packSheet, type SheetSprite } from './spriteSheet.js';

/** A sprite drawn in rows of digits: each pixel's red channel, 0 — transparent. */
function spriteOf(name: string, rows: string[]): SheetSprite {
  const pixels = Array.from(rows.join(''), Number);
  const bytes = new Uint8ClampedArray(pixels.flatMap((red) => [red, 0, 0, red > 0 ? 255 : 0]));
  return { name, width: rows[0].length, height: rows.length, bytes };
}

describe('a packed sheet', () => {
  const packed = packSheet([
    spriteOf('first', ['0000', '0120', '0030']),
    spriteOf('second', ['0004', '0000', '0005']),
  ]);

  it('keeps the sprites side by side without their empty margins', () => {
    const reds = Array.from(packed.bytes).filter((_, index) => index % 4 === 0);
    expect([packed.width, packed.height]).toEqual([3, 3]);
    expect(reds).toEqual([1, 2, 4, 0, 3, 0, 0, 0, 5]);
  });

  it('knows where each crop lies in the sheet and in its sprite', () => {
    expect(packed.sprites).toEqual({
      first: { x: 0, left: 1, top: 1, width: 2, height: 2 },
      second: { x: 2, left: 3, top: 0, width: 1, height: 3 },
    });
  });
});
