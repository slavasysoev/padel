import { describe, expect, it } from 'vitest';
import { difficulties } from '../config/bots.js';
import { lunge, sweetSpot } from '../config/players.js';
import { bandeja, drive, lobSpec, smashSpec } from '../config/shots.js';
import { makePlayer } from './players.js';
import { aimLunge, swingStyleOf } from './shots.js';
import { SwingStyle, type Player } from './types.js';

function playerAt(x: number, y: number): Player {
  const player = makePlayer(0, 0, null, 0, difficulties[0]);
  player.x = x;
  player.y = y;
  return player;
}

describe('swingStyleOf', () => {
  it('names the overhead trajectories and leaves the rest ground strokes', () => {
    expect(swingStyleOf(smashSpec.trajectory)).toBe(SwingStyle.Smash);
    expect(swingStyleOf(bandeja)).toBe(SwingStyle.Bandeja);
    expect(swingStyleOf(drive.normal)).toBe(SwingStyle.Ground);
    expect(swingStyleOf(lobSpec)).toBe(SwingStyle.Ground);
  });
});

describe('aimLunge', () => {
  it('does not lean toward a ball within comfortable reach', () => {
    const player = playerAt(5, 15);
    player.lungeX = 1;
    aimLunge(player, 5 + lunge.minDistance / 2, 15);
    expect(player.lungeX).toBe(0);
    expect(player.lungeY).toBe(0);
  });

  it('leans toward a far ball by its distance beyond the sweet spot', () => {
    const player = playerAt(5, 15);
    const distance = lunge.minDistance + 0.1;
    aimLunge(player, 5, 15 - distance);
    expect(player.lungeX).toBeCloseTo(0);
    expect(player.lungeY).toBeCloseTo(-Math.min(lunge.maxOffset, distance - sweetSpot));
  });

  it('leans no further than maxOffset', () => {
    const player = playerAt(5, 15);
    aimLunge(player, 8, 15);
    expect(player.lungeX).toBeCloseTo(lunge.maxOffset);
    expect(player.lungeY).toBeCloseTo(0);
  });
});
