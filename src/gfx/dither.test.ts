import { describe, expect, it } from 'vitest';
import { bayerThreshold, fadedBy, fillOf, keyOf } from './dither.js';

const tileSize = 4;
const tile = Array.from({ length: tileSize * tileSize }, (_, cell) =>
  bayerThreshold(cell % tileSize, Math.floor(cell / tileSize)),
);

describe('the Bayer pattern', () => {
  it('orders the pixels of a tile, every tile alike', () => {
    for (let cells = 0; cells <= tile.length; cells++) {
      const alpha = cells / tile.length;
      expect(tile.filter((threshold) => threshold < alpha)).toHaveLength(cells);
    }
    expect(bayerThreshold(tileSize + 1, 2 * tileSize + 3)).toBe(bayerThreshold(1, 3));
  });
});

describe('a color seen through', () => {
  it('is filled in its color at its alpha', () => {
    expect(fillOf({ color: '#102030', alpha: 0.5 })).toBe('rgba(16, 32, 48, 0.5)');
    expect(fillOf('#102030')).toBe('#102030');
  });

  it('looks the same for alphas of the same step', () => {
    expect(keyOf({ color: '#102030', alpha: 0.5 })).toBe(keyOf({ color: '#102030', alpha: 0.51 }));
    expect(keyOf({ color: '#102030', alpha: 0.5 })).not.toBe(
      keyOf({ color: '#102030', alpha: 0.6 }),
    );
    expect(keyOf('#102030')).toBe('#102030');
  });

  it('fades by a share of its alpha, a plain color from full', () => {
    expect(fadedBy({ color: '#102030', alpha: 0.5 }, 0.5)).toEqual({
      color: '#102030',
      alpha: 0.25,
    });
    expect(fadedBy('#102030', 0.3)).toEqual({ color: '#102030', alpha: 0.3 });
  });
});
