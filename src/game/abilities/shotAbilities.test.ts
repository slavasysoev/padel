import { beforeEach, describe, expect, it } from 'vitest';
import { berserk, curveShot, decoy, heavyShot, powerShot } from '../../config/abilities.js';
import { difficulties } from '../../config/bots.js';
import { centerX, netY } from '../../config/court.js';
import { drive } from '../../config/shots.js';
import { makePlayer } from '../players/players.js';
import type { ShotPlan } from '../ball/power.js';
import {
  rageOf,
  returnErrorScale,
  startShotAbilityFlight,
  strokeWithShotAbility,
  takeShotAbility,
  type Stroke,
} from './shotAbilities.js';
import { ball, rallyState, courtEffects } from '../state.js';
import { Ability, Team } from '../types.js';

const plan: ShotPlan = {
  from: { ...ball, x: 5, y: 17, z: 1 },
  team: Team.First,
  aimX: 3,
  aimY: 3,
  trajectory: drive.normal,
};
const stroke: Stroke = { plan, power: 0.5, error: 1 };

describe('takeShotAbility', () => {
  it('uses up the armed shot ability', () => {
    const player = makePlayer({
      team: Team.First,
      indexInTeam: 0,
      difficulty: difficulties[0],
      hasPartner: false,
    });
    player.armedShot = Ability.CurveShot;
    expect(takeShotAbility(player)).toBe(Ability.CurveShot);
    expect(player.armedShot).toBeNull();
    expect(takeShotAbility(player)).toBeNull();
  });

  it('plays every hit of a rage as a berserk one', () => {
    const player = makePlayer({
      team: Team.First,
      indexInTeam: 0,
      difficulty: difficulties[0],
      hasPartner: false,
    });
    player.effects.berserkRemaining = 1;
    expect(takeShotAbility(player)).toBe(Ability.Berserk);
  });

  it('keeps the armed shot through the return of serve', () => {
    const player = makePlayer({
      team: Team.First,
      indexInTeam: 0,
      difficulty: difficulties[0],
      hasPartner: false,
    });
    player.armedShot = Ability.CurveShot;
    rallyState.isServe = true;
    expect(takeShotAbility(player)).toBeNull();
    rallyState.isServe = false;
    expect(player.armedShot).toBe(Ability.CurveShot);
  });
});

describe('returnErrorScale', () => {
  it('whoever returns a curve shot goes wild', () => {
    const player = makePlayer({
      team: Team.Second,
      indexInTeam: 0,
      difficulty: difficulties[0],
      hasPartner: false,
    });
    rallyState.lastShotAbility = Ability.CurveShot;
    expect(returnErrorScale(player)).toBe(curveShot.returnErrorScale);
    rallyState.lastShotAbility = null;
  });

  it('whoever returns a rage hit goes wilder as the rage grows', () => {
    const player = makePlayer({
      team: Team.Second,
      indexInTeam: 0,
      difficulty: difficulties[0],
      hasPartner: false,
    });
    rallyState.lastShotAbility = Ability.Berserk;
    rallyState.lastHitRage = 0;
    expect(returnErrorScale(player)).toBe(berserk.returnErrorScale.start);
    rallyState.lastHitRage = 1;
    expect(returnErrorScale(player)).toBe(berserk.returnErrorScale.end);
    rallyState.lastShotAbility = null;
  });
});

describe('rageOf', () => {
  it('grows from 0 as the rage starts to 1 as it ends, and is 0 outside it', () => {
    const player = makePlayer({
      team: Team.First,
      indexInTeam: 0,
      difficulty: difficulties[0],
      hasPartner: false,
    });
    expect(rageOf(player)).toBe(0);
    player.effects.berserkRemaining = berserk.time;
    expect(rageOf(player)).toBe(0);
    player.effects.berserkRemaining = berserk.time / 4;
    expect(rageOf(player)).toBeCloseTo(0.75);
  });
});

describe('strokeWithShotAbility', () => {
  it('a rage hits truer and faster as it grows', () => {
    const early = strokeWithShotAbility(Ability.Berserk, stroke, 0);
    const late = strokeWithShotAbility(Ability.Berserk, stroke, 1);
    expect(early.error).toBe(stroke.error * berserk.errorScale.start);
    expect(late.error).toBe(stroke.error * berserk.errorScale.end);
    expect(late.plan).not.toEqual(early.plan);
  });

  it('leaves a hit without a shot ability as it is', () => {
    expect(strokeWithShotAbility(null, stroke)).toBe(stroke);
  });

  it('a power shot flies true', () => {
    const powered = strokeWithShotAbility(Ability.PowerShot, stroke);
    expect(powered.error).toBe(stroke.error * powerShot.errorScale);
  });

  it('a heavy shot drops just past the net, closer to the middle, along its own trajectory', () => {
    const heavy = strokeWithShotAbility(Ability.HeavyShot, stroke);
    expect(heavy.plan.aimX).toBe(plan.aimX + (centerX - plan.aimX) * heavyShot.towardMiddle);
    expect(heavy.plan.aimY).toBe(netY - heavyShot.depth);
    expect(heavy.plan.trajectory).toBe(heavyShot.trajectory);
  });
});

describe('startShotAbilityFlight', () => {
  beforeEach(() => {
    ball.kick = 0;
    courtEffects.decoy = null;
  });

  it('a curve shot kicks out toward the side', () => {
    startShotAbilityFlight(Ability.CurveShot, plan, stroke.power);
    expect(ball.kick).toBe(-curveShot.kickSpeed);
    startShotAbilityFlight(Ability.CurveShot, { ...plan, aimX: 2 * centerX - plan.aimX }, 0);
    expect(ball.kick).toBe(curveShot.kickSpeed);
  });

  /** Where across the court the decoy flies to at the depth of the plan's aim. */
  function decoyAimX(shotPlan: ShotPlan): number {
    startShotAbilityFlight(Ability.Decoy, shotPlan, stroke.power);
    const fake = courtEffects.decoy;
    if (!fake) {
      return NaN;
    }
    return ball.x + (fake.velocityX / fake.velocityY) * (shotPlan.aimY - ball.y);
  }

  it('a decoy is aimed as far on the other side of the middle', () => {
    Object.assign(ball, plan.from);
    expect(decoyAimX(plan)).toBeCloseTo(2 * centerX - plan.aimX);
  });

  it('a decoy aimed near the middle flies at least its minimum apart', () => {
    Object.assign(ball, plan.from);
    const nearMiddle = { ...plan, aimX: centerX - decoy.minApart / 4 };
    expect(decoyAimX(nearMiddle)).toBeCloseTo(nearMiddle.aimX + decoy.minApart);
  });
});
