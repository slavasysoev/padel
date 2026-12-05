import { describe, expect, it } from 'vitest';
import { serve } from '../config/shots.js';
import { droppedBallZ, serveTurnSpeed } from './serve.js';

describe('droppedBallZ', () => {
  it('starts at the hip, touches the floor after the drop and rises to the contact height', () => {
    expect(droppedBallZ(0)).toBeCloseTo(serve.holdZ);
    expect(droppedBallZ(serve.dropTime)).toBeCloseTo(0);
    expect(droppedBallZ(serve.dropTime + serve.riseTime)).toBeCloseTo(serve.height);
  });

  it('keeps falling during the drop and keeps rising after the bounce', () => {
    const shares = [0, 0.25, 0.5, 0.75, 1];
    const drop = shares.map((share) => droppedBallZ(share * serve.dropTime * 0.999));
    const rise = shares.map((share) => droppedBallZ(serve.dropTime + share * serve.riseTime));
    for (let index = 1; index < shares.length; index++) {
      expect(drop[index]).toBeLessThan(drop[index - 1]);
      expect(rise[index]).toBeGreaterThan(rise[index - 1]);
    }
  });

  it('waits at the contact height once risen', () => {
    expect(droppedBallZ(serve.dropTime + 2 * serve.riseTime)).toBeCloseTo(serve.height);
  });
});

describe('serveTurnSpeed', () => {
  it('starts slow so that a tap nudges the aim, and speeds up to the full speed', () => {
    expect(serveTurnSpeed(0)).toBe(serve.aimTurnSpeedStart);
    expect(serveTurnSpeed(serve.aimTurnRampTime / 2)).toBeCloseTo(
      (serve.aimTurnSpeedStart + serve.aimTurnSpeed) / 2,
    );
    expect(serveTurnSpeed(serve.aimTurnRampTime * 2)).toBe(serve.aimTurnSpeed);
  });
});
