import { describe, expect, it } from 'vitest';
import { crowdView } from '../../config/venue.js';
import { Gaze, gazeAt, gazeToward, type CrowdLook, type SpectatorPlace } from './spectators.js';

const place = (y: number): SpectatorPlace => ({
  seatX: 0,
  standX: 0,
  y,
  z: 0,
  row: 0,
  facing: 1,
  index: 0,
});
const lookY = 10;

describe('where a spectator looks', () => {
  it('is straight on when the crowd watches nothing in particular', () => {
    expect(gazeToward(place(2), null)).toBe(Gaze.Ahead);
  });

  it('is toward the far end when the court half watched is beyond the dead zone that way', () => {
    expect(gazeToward(place(lookY + crowdView.lookDeadZone + 1), lookY)).toBe(Gaze.Far);
  });

  it('is toward the near end when it is beyond the dead zone the other way', () => {
    expect(gazeToward(place(lookY - crowdView.lookDeadZone - 1), lookY)).toBe(Gaze.Near);
  });

  it('is straight on within the dead zone', () => {
    expect(gazeToward(place(lookY + crowdView.lookDeadZone), lookY)).toBe(Gaze.Ahead);
    expect(gazeToward(place(lookY - crowdView.lookDeadZone), lookY)).toBe(Gaze.Ahead);
  });
});

describe('where the crowd looks', () => {
  const spectators = Array.from({ length: 300 }, (_, index) => ({ ...place(0), index }));
  const gazesAt = (look: CrowdLook): Gaze[] => spectators.map((one) => gazeAt(one, look));
  const watching = { y: 20, previousY: null, hit: 1, ballY: null, ballStretch: null, waveY: null };
  const turned = (gazes: Gaze[]): number => gazes.filter((gaze) => gaze === Gaze.Near).length;
  const lastStage = crowdView.look.delaySteps;

  it('turns spectators one after another, not all at once', () => {
    const counts = Array.from({ length: lastStage + 1 }, (_, stage) =>
      turned(gazesAt({ ...watching, stage })),
    );
    expect(counts[0]).toBeLessThan(counts[lastStage]);
    expect(counts).toEqual([...counts].sort((first, second) => first - second));
  });

  it('is missed by some, who keep looking where they did', () => {
    const missed = 1 - turned(gazesAt({ ...watching, stage: lastStage })) / spectators.length;
    expect(missed).toBeGreaterThan(crowdView.look.ignoreShare / 2);
    expect(missed).toBeLessThan(crowdView.look.ignoreShare * 2);
  });

  it('is missed by different spectators at different hits', () => {
    expect(gazesAt({ ...watching, stage: lastStage, hit: 1 })).not.toEqual(
      gazesAt({ ...watching, stage: lastStage, hit: 2 }),
    );
  });

  it('is the ball for everyone under it, whatever the delay or the miss', () => {
    const under = { ...watching, stage: 0, ballY: 20, ballStretch: { fromY: -1, toY: 1 } };
    expect(new Set(gazesAt(under))).toEqual(new Set([Gaze.Near]));
  });

  it('is the hit for those not under the ball', () => {
    const away = { ...watching, stage: lastStage, ballY: 20, ballStretch: { fromY: 50, toY: 60 } };
    expect(gazesAt(away)).toEqual(gazesAt({ ...away, ballStretch: null }));
  });
});
