import { describe, expect, it, vi } from 'vitest';
import { ballLook } from '../../config/render.js';
import { ballSprites } from '../../gfx/sprites.js';
import { GameEventKind } from '../../game/types.js';
import {
  ballRows,
  glintStep,
  SquashAxis,
  squashAxisOf,
  squashedSprite,
  updateBallSquash,
} from './ballLook.js';
import type { Ball } from '../../game/types.js';

// The sprites are read from assets/ in the game; here, as they are drawn there.
vi.mock('../../gfx/sprites.js', () => {
  const sprites = {
    big: ['..ooo..', '.owyyo.', 'oyyyyso', 'oyyyyso', 'oyyssso', '.ossso.', '..ooo..'],
    small: ['.ooo.', 'owyso', 'oyyso', 'ossso', '.ooo.'],
  };
  return { ballSprites: () => sprites };
});

const ball: Ball = {
  x: 0,
  y: 0,
  z: 1,
  velocityX: 1,
  velocityY: 0,
  velocityZ: 0,
  spin: 0,
  weight: 1,
  kick: 0,
  isOut: false,
  gravityScale: 1,
  pace: 1,
};

describe('squashedSprite', () => {
  it('a floor bounce makes the ball a row lower and a column wider', () => {
    const rows = squashedSprite(ballSprites().big, SquashAxis.Vertical);
    expect(rows).toHaveLength(ballSprites().big.length - 1);
    expect(rows[0]).toHaveLength(ballSprites().big[0].length + 1);
  });

  it('a strike makes it a column narrower and a row higher', () => {
    const rows = squashedSprite(ballSprites().small, SquashAxis.Horizontal);
    expect(rows).toHaveLength(ballSprites().small.length + 1);
    expect(rows[0]).toHaveLength(ballSprites().small[0].length - 1);
  });
});

describe('squashAxisOf', () => {
  it('the floor squeezes from below, a racket from the side, a bump not at all', () => {
    expect(squashAxisOf(GameEventKind.Floor)).toBe(SquashAxis.Vertical);
    expect(squashAxisOf(GameEventKind.Hit)).toBe(SquashAxis.Horizontal);
    expect(squashAxisOf(GameEventKind.Bump)).toBeNull();
  });
});

describe('the ball squashes for a moment after a strike', () => {
  it('shows the squashed sprite until the squash time passes', () => {
    updateBallSquash([{ kind: GameEventKind.Floor, x: 0, y: 0, z: 0 }], 10);
    expect(ballRows(ball, true, 10 + ballLook.squashTime / 2, true)).toHaveLength(
      ballSprites().big.length - 1,
    );
    expect(ballRows(ball, true, 10 + ballLook.squashTime * 2, true)).toBe(ballSprites().big);
  });

  it('a decoy is not squashed', () => {
    updateBallSquash([{ kind: GameEventKind.Floor, x: 0, y: 0, z: 0 }], 10);
    expect(ballRows(ball, true, 10, false)).toBe(ballSprites().big);
  });
});

describe('glintStep', () => {
  it('stands still on a ball with little spin', () => {
    expect(glintStep({ ...ball, spin: ballLook.minSpin / 2 }, 1)).toBeNull();
  });

  it('circles the other way with the opposite spin and when the ball flies left', () => {
    const time = 0.5;
    const topspin = glintStep({ ...ball, spin: 1 }, time);
    const backspin = glintStep({ ...ball, spin: -1 }, time);
    const flyingLeft = glintStep({ ...ball, spin: 1, velocityX: -1 }, time);
    expect(backspin).toBe(flyingLeft);
    expect(topspin).not.toBe(backspin);
  });

  it('moves the glint one cell at a time', () => {
    const steps = [0, 0.05, 0.1, 0.15].map((time) => glintStep({ ...ball, spin: 1 }, time));
    expect(new Set(steps).size).toBeGreaterThan(1);
  });
});
