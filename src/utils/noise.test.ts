import { describe, expect, it } from 'vitest';
import { valueNoise } from './noise.js';
import { hashRandom } from './random.js';

describe('valueNoise', () => {
  it('is the random value of the point at whole coordinates', () => {
    expect(valueNoise(3, 5)).toBeCloseTo(hashRandom(3, 5));
  });

  it('blends the values of the neighbors halfway between them', () => {
    expect(valueNoise(3.5, 5)).toBeCloseTo((hashRandom(3, 5) + hashRandom(4, 5)) / 2);
  });
});
