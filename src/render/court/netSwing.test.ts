import { describe, expect, it } from 'vitest';
import { courtWidth, netHeight } from '../../config/court.js';
import { effects } from '../../config/render.js';
import { difficulties } from '../../config/bots.js';
import { makePlayer } from '../../game/players/players.js';
import { GameEventKind, type GameEventOf, Team } from '../../game/types.js';
import { isNetMoving, netShiftAt, strikeNet, swingNet } from './netSwing.js';

const { columns, rows, maxPixels } = effects.net;
const middle = (columns - 1) / 2;
const top = rows - 1;
const frame = 1 / 60;

type NetImpact = GameEventOf<typeof GameEventKind.Net | typeof GameEventKind.NetTouch>;

/** Whoever runs into the net. */
const toucher = makePlayer({
  team: Team.First,
  indexInTeam: 0,
  difficulty: difficulties[0],
  hasPartner: false,
});

function ballImpact(
  overrides: { kind?: NetImpact['kind']; impactSpeed?: number; impactDirection?: number } = {},
): NetImpact {
  const { kind = GameEventKind.Net, impactSpeed = 10, impactDirection = 1 } = overrides;
  const hit = { x: courtWidth / 2, y: 10, z: netHeight, impactSpeed, impactDirection };
  return kind === GameEventKind.NetTouch ? { ...hit, kind, toucher } : { ...hit, kind };
}

function swingFor(seconds: number, each?: () => void): void {
  for (let elapsed = 0; elapsed < seconds; elapsed += frame) {
    swingNet(frame);
    each?.();
  }
}

describe('net cloth', () => {
  it('stays put until struck', () => {
    expect(isNetMoving()).toBe(false);
  });

  it('is pushed the way the ball goes, most at the cord', () => {
    strikeNet(ballImpact());
    let cord = 0;
    let belly = 0;
    swingFor(0.1, () => {
      cord = Math.max(cord, netShiftAt(middle, top));
      belly = Math.max(belly, netShiftAt(middle, 1));
    });
    // Toward the camera for a ball going toward larger y.
    expect(cord).toBeGreaterThan(2);
    expect(belly).toBeLessThan(cord / 3);
    swingFor(10);
  });

  it('goes the other way for a ball going toward smaller y', () => {
    strikeNet(ballImpact({ impactDirection: -1 }));
    let cord = 0;
    swingFor(0.1, () => {
      cord = Math.min(cord, netShiftAt(middle, top));
    });
    expect(cord).toBeLessThan(-2);
    swingFor(10);
  });

  it('dents deeper the harder the ball, the hardest still told apart', () => {
    const peaks = [6, 12, 25, 35].map((impactSpeed) => {
      strikeNet(ballImpact({ impactSpeed }));
      let peak = 0;
      swingFor(0.3, () => {
        peak = Math.max(peak, netShiftAt(middle, top));
      });
      swingFor(10);
      return peak;
    });
    for (let index = 1; index < peaks.length; index++) {
      expect(peaks[index]).toBeGreaterThan(peaks[index - 1] + 0.3);
    }
    expect(peaks[peaks.length - 1]).toBeLessThan(maxPixels);
  });

  it('is dented by a player running into it more than by a ball as fast', () => {
    const peakOf = (kind: NetImpact['kind']): number => {
      strikeNet(ballImpact({ kind, impactSpeed: 4 }));
      let peak = 0;
      swingFor(0.3, () => {
        peak = Math.max(peak, netShiftAt(middle, top));
      });
      swingFor(10);
      return peak;
    };
    expect(peakOf(GameEventKind.NetTouch)).toBeGreaterThan(peakOf(GameEventKind.Net) * 2);
  });

  it('keeps the posts and the floor still while swinging', () => {
    strikeNet(ballImpact({ impactSpeed: 30 }));
    swingFor(2, () => {
      for (let row = 0; row < rows; row++) {
        expect(netShiftAt(0, row)).toBe(0);
        expect(netShiftAt(columns - 1, row)).toBe(0);
      }
      for (let column = 0; column < columns; column++) {
        expect(netShiftAt(column, 0)).toBe(0);
      }
    });
    swingFor(10);
  });

  it('never moves further than the limit', () => {
    strikeNet(ballImpact({ impactSpeed: 1000, kind: GameEventKind.NetTouch }));
    let furthest = 0;
    swingFor(2, () => {
      for (let column = 0; column < columns; column++) {
        furthest = Math.max(furthest, Math.abs(netShiftAt(column, top)));
      }
    });
    expect(furthest).toBeLessThanOrEqual(maxPixels);
    swingFor(10);
  });

  it('carries the dent along the cord to both posts alike', () => {
    strikeNet(ballImpact());
    swingFor(0.3);
    expect(netShiftAt(middle - 10, top)).toBeCloseTo(netShiftAt(middle + 10, top), 6);
    swingFor(10);
  });

  it('swings back past rest, then calms down for good', () => {
    strikeNet(ballImpact());
    let lowest = Infinity;
    let highest = -Infinity;
    swingFor(5, () => {
      lowest = Math.min(lowest, netShiftAt(middle, top));
      highest = Math.max(highest, netShiftAt(middle, top));
    });
    expect(lowest).toBeLessThan(-0.5);
    expect(highest).toBeGreaterThan(2);
    expect(isNetMoving()).toBe(false);
    expect(netShiftAt(middle, top)).toBe(0);
  });
});
