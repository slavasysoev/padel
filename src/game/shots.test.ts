import { describe, expect, it } from 'vitest';
import { difficulties } from '../config/bots.js';
import { centerX } from '../config/court.js';
import { controlsPlayerOne } from '../input/controls.js';
import { comfortZ, lunge, sweetSpot } from '../config/players.js';
import { bandeja, drive, humanAim, lobSpec, smashSpec } from '../config/shots.js';
import { makePlayer } from './players.js';
import { aimSwing, chargingRallyPlan, rallyAimX, swingStyleOf, updateRallyAim } from './shots.js';
import { ball } from './state.js';
import { SwingStyle, type Player, type Team } from './types.js';

function playerAt(x: number, y: number, team: Team = 0): Player {
  const player = makePlayer(team, 0, null, 0, difficulties[0], false);
  player.x = x;
  player.y = y;
  return player;
}

describe('swingStyleOf', () => {
  it('names the overhead trajectories and leaves the rest ground strokes', () => {
    expect(swingStyleOf(smashSpec.trajectory, false)).toBe(SwingStyle.Smash);
    expect(swingStyleOf(bandeja, false)).toBe(SwingStyle.Bandeja);
    expect(swingStyleOf(drive.normal, false)).toBe(SwingStyle.Ground);
    expect(swingStyleOf(lobSpec, false)).toBe(SwingStyle.Ground);
  });

  it('volleys a ball before the bounce, except overhead', () => {
    expect(swingStyleOf(drive.normal, true)).toBe(SwingStyle.Volley);
    expect(swingStyleOf(lobSpec, true)).toBe(SwingStyle.Volley);
    expect(swingStyleOf(smashSpec.trajectory, true)).toBe(SwingStyle.Smash);
    expect(swingStyleOf(bandeja, true)).toBe(SwingStyle.Bandeja);
  });
});

describe('aimSwing', () => {
  it('does not lean toward a ball within comfortable reach', () => {
    const player = playerAt(5, 15);
    player.lungeX = 1;
    aimSwing(player, 5 + lunge.minDistance / 2, 15);
    expect(player.lungeX).toBe(0);
    expect(player.lungeY).toBe(0);
  });

  it('leans toward a far ball by its distance beyond the sweet spot', () => {
    const player = playerAt(5, 15);
    const distance = lunge.minDistance + 0.1;
    aimSwing(player, 5, 15 - distance);
    expect(player.lungeX).toBeCloseTo(0);
    expect(player.lungeY).toBeCloseTo(-Math.min(lunge.maxOffset, distance - sweetSpot));
  });

  it('leans no further than maxOffset', () => {
    const player = playerAt(5, 15);
    aimSwing(player, 8, 15);
    expect(player.lungeX).toBeCloseTo(lunge.maxOffset);
    expect(player.lungeY).toBeCloseTo(0);
  });

  it('plays a backhand on the side away from the racket arm', () => {
    const near = playerAt(5, 15, 0);
    aimSwing(near, 4.5, 15);
    expect(near.isBackhand).toBe(true);
    aimSwing(near, 5.5, 15);
    expect(near.isBackhand).toBe(false);
    // The far team faces the camera: its racket arm is toward lower x.
    const far = playerAt(5, 5, 1);
    aimSwing(far, 5.5, 5);
    expect(far.isBackhand).toBe(true);
  });
});

describe('chargingRallyPlan', () => {
  function ballAt(z: number, velocityZ: number): void {
    Object.assign(ball, { x: 5, y: 16.2, z, velocityX: 0, velocityY: 1, velocityZ, isOut: false });
  }

  it('meets a low rising ball once it has climbed to a comfortable height', () => {
    ballAt(0.05, 4);
    const plan = chargingRallyPlan(playerAt(5, 16), controlsPlayerOne);
    expect(plan.from.z).toBeGreaterThanOrEqual(comfortZ);
  });

  it('meets a low falling ball at once', () => {
    ballAt(0.3, -1);
    const plan = chargingRallyPlan(playerAt(5, 16), controlsPlayerOne);
    expect(plan.from.z).toBeLessThan(comfortZ);
  });
});

describe('rallyAimX', () => {
  it('aims at the center line with no side held', () => {
    expect(rallyAimX(0, 0)).toBe(centerX);
    expect(rallyAimX(0, 1)).toBe(centerX);
  });

  it('aims further aside the longer the side is held, up to maxOffset', () => {
    expect(rallyAimX(-1, 0)).toBeCloseTo(centerX - humanAim.minOffset);
    expect(rallyAimX(1, humanAim.fullOffsetTime / 2)).toBeCloseTo(
      centerX + (humanAim.minOffset + humanAim.maxOffset) / 2,
    );
    expect(rallyAimX(1, humanAim.fullOffsetTime * 2)).toBeCloseTo(centerX + humanAim.maxOffset);
  });
});

describe('updateRallyAim', () => {
  it('keeps the side and its time when no side is held', () => {
    const player = playerAt(5, 16);
    player.aimSide = 1;
    player.aimHeldTime = 0.3;
    updateRallyAim(player, controlsPlayerOne, 0.1);
    expect(player.aimSide).toBe(1);
    expect(player.aimHeldTime).toBeCloseTo(0.3);
  });
});
