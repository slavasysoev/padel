import { describe, expect, it } from 'vitest';
import { groundFarY } from '../config/venue.js';
import { isBehindGround } from './projection.js';

describe('isBehindGround', () => {
  it('hides what has fallen past the far edge, not what flies over it', () => {
    expect(isBehindGround({ x: 5, y: groundFarY - 5, z: 2 })).toBe(false);
    expect(isBehindGround({ x: 5, y: groundFarY - 5, z: -5 })).toBe(true);
  });

  it('hides nothing on the ground', () => {
    expect(isBehindGround({ x: 5, y: groundFarY, z: 0 })).toBe(false);
    expect(isBehindGround({ x: 5, y: 10, z: 0 })).toBe(false);
  });
});
