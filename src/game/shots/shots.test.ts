import { describe, expect, it } from 'vitest';
import { powerShot } from '../../config/abilities.js';
import { difficulties } from '../../config/bots.js';
import { backWallHeight, centerX, netY, sideWallHeight } from '../../config/court.js';
import { humanControls } from '../../input/controls.js';
import { comfortZ, lowBallZ, lunge, sweetSpot, tweener } from '../../config/players.js';
import {
  bajada,
  bandeja,
  chiquita,
  contrapared,
  dejada,
  dejadaNetDistance,
  drive,
  gancho,
  heavyHitStop,
  humanAim,
  lobSpec,
  porCuatro,
  rulo,
  outsideLob,
  slicedDrive,
  slicedLob,
  smashSpec,
  vibora,
  type Trajectory,
} from '../../config/shots.js';
import { makePlayer } from '../players/players.js';
import {
  aimSwing,
  chargingRallyPlan,
  chargingSwingStyle,
  hitStopOf,
  humanHit,
  isContraparedBall,
  rallyAimX,
  shotTrajectory,
  swingStyleOf,
  updateRallyAim,
  type Contact,
} from './shots.js';
import { stepBall } from '../ball/physics.js';
import { launchBall } from '../ball/power.js';
import { startMatch } from '../match/match.js';
import { ball, matchState, rallyState } from '../state.js';
import {
  Ability,
  GameMode,
  PhysicsEventType,
  StrokeKind,
  SwingStyle,
  type Ball,
  type HumanPlayer,
  type Intercept,
  type Player,
  Team,
} from '../types.js';

function playerAt(x: number, y: number, team: Team = Team.First): Player {
  const player = makePlayer({
    team: team,
    indexInTeam: 0,
    difficulty: difficulties[0],
    hasPartner: false,
  });
  player.x = x;
  player.y = y;
  return player;
}

/** A near-team human at (x, y). */
function humanAt(x: number, y: number): HumanPlayer {
  const player = makePlayer({
    team: Team.First,
    indexInTeam: 0,
    difficulty: difficulties[0],
    hasPartner: false,
    human: { controls: humanControls, number: 1 },
  });
  Object.assign(player, { x, y });
  return player;
}

describe('chargingSwingStyle', () => {
  const styleAt = (
    z: number,
    bounces: number,
    stroke: StrokeKind = StrokeKind.Drive,
  ): SwingStyle => {
    const player = humanAt(centerX, netY + 5);
    player.chargeStroke = stroke;
    const target = { x: centerX, y: netY + 5, z, time: 1, bounces, isContraparedBall: false };
    return chargingSwingStyle(player, humanControls, target);
  };

  it('with no keys held is by the height and the bounce of the ball', () => {
    expect(styleAt(1, 0)).toBe(SwingStyle.Volley);
    expect(styleAt(1, 1)).toBe(SwingStyle.Ground);
    expect(styleAt(1.5, 0)).toBe(SwingStyle.Smash);
  });

  it('charging a lob is a lob', () => {
    expect(styleAt(1, 1, StrokeKind.Lob)).toBe(SwingStyle.Lob);
  });
});

describe('shotTrajectory', () => {
  const baseline: Contact = { z: 1, netDistance: 8, isOffBackGlass: false, isBesideCourt: false };
  const overhead: Contact = {
    z: 1.35,
    netDistance: 3,
    isOffBackGlass: false,
    isBesideCourt: false,
  };
  const atNet: Contact = { z: 1.05, netDistance: 2, isOffBackGlass: false, isBesideCourt: false };
  const offGlass: Contact = { z: 1, netDistance: 9, isOffBackGlass: true, isBesideCourt: false };

  it('plays a lob, a contrapared with down and a sliced lob with up', () => {
    expect(shotTrajectory({ stroke: StrokeKind.Lob, arc: 0 }, baseline)).toBe(lobSpec);
    expect(shotTrajectory({ stroke: StrokeKind.Lob, arc: -1 }, baseline)).toBe(
      contrapared.trajectory,
    );
    expect(shotTrajectory({ stroke: StrokeKind.Lob, arc: 1 }, baseline)).toBe(slicedLob);
  });

  it('plays an outside lob from beside the court', () => {
    expect(
      shotTrajectory({ stroke: StrokeKind.Lob, arc: -1 }, { ...baseline, isBesideCourt: true }),
    ).toBe(outsideLob);
  });

  it('smashes for a por 4 with down held only close to the net', () => {
    expect(
      shotTrajectory({ stroke: StrokeKind.Drive, arc: -1 }, { ...overhead, netDistance: 2 }),
    ).toBe(porCuatro.trajectory);
    expect(
      shotTrajectory({ stroke: StrokeKind.Drive, arc: -1 }, { ...overhead, netDistance: 5 }),
    ).toBe(smashSpec.trajectory);
  });

  it('picks the overhead stroke from the arrows and slice', () => {
    expect(shotTrajectory({ stroke: StrokeKind.Drive, arc: 0 }, overhead)).toBe(
      smashSpec.trajectory,
    );
    expect(shotTrajectory({ stroke: StrokeKind.Drive, arc: 1 }, overhead)).toBe(rulo);
    expect(shotTrajectory({ stroke: StrokeKind.Slice, arc: 0 }, overhead)).toBe(bandeja);
    expect(shotTrajectory({ stroke: StrokeKind.Slice, arc: -1 }, overhead)).toBe(vibora.trajectory);
  });

  it('plays down and slice as a gancho at the net, a dejada near it, a chiquita further back', () => {
    expect(shotTrajectory({ stroke: StrokeKind.Slice, arc: -1 }, atNet)).toBe(gancho.trajectory);
    expect(shotTrajectory({ stroke: StrokeKind.Slice, arc: -1 }, { ...atNet, z: 0.5 })).toBe(
      dejada,
    );
    expect(
      shotTrajectory(
        { stroke: StrokeKind.Slice, arc: -1 },
        { ...atNet, netDistance: dejadaNetDistance },
      ),
    ).toBe(chiquita);
    expect(shotTrajectory({ stroke: StrokeKind.Drive, arc: 0 }, atNet)).toBe(drive.normal);
  });

  it('hits a high ball come off the own back glass down as a bajada', () => {
    expect(shotTrajectory({ stroke: StrokeKind.Drive, arc: 0 }, offGlass)).toBe(bajada.trajectory);
    expect(shotTrajectory({ stroke: StrokeKind.Drive, arc: 1 }, offGlass)).toBe(bajada.trajectory);
    expect(shotTrajectory({ stroke: StrokeKind.Drive, arc: 0 }, { ...offGlass, z: 0.7 })).toBe(
      drive.normal,
    );
    expect(shotTrajectory({ stroke: StrokeKind.Lob, arc: 0 }, offGlass)).toBe(lobSpec);
  });
});

describe('swingStyleOf', () => {
  it('names the overhead trajectories and leaves the rest ground strokes', () => {
    expect(swingStyleOf(smashSpec.trajectory, false)).toBe(SwingStyle.Smash);
    expect(swingStyleOf(rulo, false)).toBe(SwingStyle.Rulo);
    expect(swingStyleOf(bandeja, false)).toBe(SwingStyle.Bandeja);
    expect(swingStyleOf(vibora.trajectory, false)).toBe(SwingStyle.Vibora);
    expect(swingStyleOf(gancho.trajectory, true)).toBe(SwingStyle.Gancho);
    expect(swingStyleOf(porCuatro.trajectory, false)).toBe(SwingStyle.PorCuatro);
    expect(swingStyleOf(bajada.trajectory, false)).toBe(SwingStyle.Bajada);
    expect(swingStyleOf(slicedDrive.normal, false)).toBe(SwingStyle.Slice);
    expect(swingStyleOf(chiquita, false)).toBe(SwingStyle.Chiquita);
    expect(swingStyleOf(dejada, true)).toBe(SwingStyle.Dejada);
    expect(swingStyleOf(drive.normal, false)).toBe(SwingStyle.Ground);
    expect(swingStyleOf(lobSpec, false)).toBe(SwingStyle.Lob);
    expect(swingStyleOf(slicedLob, false)).toBe(SwingStyle.Lob);
    expect(swingStyleOf(contrapared.trajectory, false)).toBe(SwingStyle.Contrapared);
  });

  it('volleys a ball before the bounce, except overhead', () => {
    expect(swingStyleOf(drive.normal, true)).toBe(SwingStyle.Volley);
    expect(swingStyleOf(slicedDrive.flat, true)).toBe(SwingStyle.Volley);
    expect(swingStyleOf(chiquita, true)).toBe(SwingStyle.Volley);
    expect(swingStyleOf(lobSpec, true)).toBe(SwingStyle.Lob);
    expect(swingStyleOf(smashSpec.trajectory, true)).toBe(SwingStyle.Smash);
    expect(swingStyleOf(bandeja, true)).toBe(SwingStyle.Bandeja);
  });
});

describe('aimSwing', () => {
  it('does not lean toward a ball within comfortable reach', () => {
    const player = playerAt(5, 15);
    player.lungeX = 1;
    aimSwing(player, 5 + lunge.minDistance / 2, 15, 1);
    expect(player.lungeX).toBe(0);
    expect(player.lungeY).toBe(0);
  });

  it('leans toward a far ball by its distance beyond the sweet spot', () => {
    const player = playerAt(5, 15);
    const distance = lunge.minDistance + 0.1;
    aimSwing(player, 5, 15 - distance, 1);
    expect(player.lungeX).toBeCloseTo(0);
    expect(player.lungeY).toBeCloseTo(-Math.min(lunge.maxOffset, distance - sweetSpot));
  });

  it('leans no further than maxOffset', () => {
    const player = playerAt(5, 15);
    aimSwing(player, 8, 15, 1);
    expect(player.lungeX).toBeCloseTo(lunge.maxOffset);
    expect(player.lungeY).toBeCloseTo(0);
  });

  it('plays a backhand on the side away from the racket arm', () => {
    const near = playerAt(5, 15, Team.First);
    aimSwing(near, 4.5, 15, 1);
    expect(near.isBackhand).toBe(true);
    aimSwing(near, 5.5, 15, 1);
    expect(near.isBackhand).toBe(false);
    // The far team faces the camera: its racket arm is toward lower x.
    const far = playerAt(5, 5, Team.Second);
    aimSwing(far, 5.5, 5, 1);
    expect(far.isBackhand).toBe(true);
  });
});

describe('aimSwing running back', () => {
  it('meets a low ball that got past between the legs, but not a higher one, one ahead or standing', () => {
    const player = makePlayer({
      team: Team.First,
      indexInTeam: 0,
      difficulty: difficulties[0],
      hasPartner: false,
    });
    Object.assign(player, { x: 5, y: 15, velocityY: tweener.minSpeed + 1 });
    aimSwing(player, 5.2, 15.4, 0.5);
    expect(player.isTweener).toBe(true);
    aimSwing(player, 5.2, 15.4, tweener.maxZ + 0.1);
    expect(player.isTweener).toBe(false);
    aimSwing(player, 5.2, 14.8, 0.5);
    expect(player.isTweener).toBe(false);
    player.velocityY = 0;
    aimSwing(player, 5.2, 15.4, 0.5);
    expect(player.isTweener).toBe(false);
  });
});

describe('aimSwing at a low ball', () => {
  it('bends deep below the low height only', () => {
    const player = playerAt(5, 15);
    aimSwing(player, 5.5, 15, lowBallZ - 0.1);
    expect(player.contactZ).toBeLessThan(lowBallZ);
    aimSwing(player, 5.5, 15, lowBallZ + 0.1);
    expect(player.contactZ).toBeGreaterThan(lowBallZ);
  });
});

describe('isContraparedBall', () => {
  const target: Intercept = { x: 5, y: 15, z: 1, time: 1, bounces: 0, isContraparedBall: true };

  it('a bot plays the ball its target flag says', () => {
    expect(isContraparedBall(playerAt(5, 15), target)).toBe(true);
    expect(isContraparedBall(playerAt(5, 15), { ...target, isContraparedBall: false })).toBe(false);
  });

  it('a human does not go by the flag: only a lob with down held is played off the glass', () => {
    const player = playerAt(5, 15);
    player.controls = humanControls;
    expect(isContraparedBall(player, target)).toBe(false);
  });
});

describe('chargingRallyPlan', () => {
  function ballAt(z: number, velocityZ: number): void {
    Object.assign(ball, { x: 5, y: 16.2, z, velocityX: 0, velocityY: 1, velocityZ, isOut: false });
  }

  it('meets a low rising ball once it has climbed to a comfortable height', () => {
    ballAt(0.05, 4);
    const plan = chargingRallyPlan(humanAt(5, 16), humanControls);
    expect(plan.from.z).toBeGreaterThanOrEqual(comfortZ);
  });

  it('meets a low falling ball at once', () => {
    ballAt(0.3, -1);
    const plan = chargingRallyPlan(humanAt(5, 16), humanControls);
    expect(plan.from.z).toBeLessThan(comfortZ);
  });
});

describe('rallyAimX', () => {
  it('aims at the center line with no side held', () => {
    expect(rallyAimX(0)).toBe(centerX);
  });

  it('aims the offset toward the side held', () => {
    expect(rallyAimX(-1)).toBeCloseTo(centerX - humanAim.offset);
    expect(rallyAimX(1)).toBeCloseTo(centerX + humanAim.offset);
  });
});

describe('updateRallyAim', () => {
  it('keeps the side when no side is held', () => {
    const player = humanAt(5, 16);
    player.aimSide = 1;
    updateRallyAim(player, humanControls);
    expect(player.aimSide).toBe(1);
  });
});

describe('named shots in flight', () => {
  /**
   * Flies a shot by the first team from (x, y, z) at (aimX, net − 6) until its second bounce, out of play
   * or out of the court.
   */
  function fly(
    trajectory: Trajectory,
    from: [number, number, number],
    aimX: number,
    power: number,
  ) {
    const [x, y, z] = from;
    const flying: Ball = { ...ball, x, y, z, spin: 0, weight: 1, kick: 0, isOut: false };
    launchBall(
      flying,
      { from: { ...flying }, team: Team.First, aimX, aimY: 4, trajectory },
      power,
      0,
    );
    const bounces: Ball[] = [];
    let hasExited = false;
    for (let step = 0; step < 2000 && !flying.isOut && !hasExited && bounces.length < 2; step++) {
      for (const event of stepBall(flying, 1 / 240)) {
        if (event.type === PhysicsEventType.Floor) {
          bounces.push({ ...flying });
        }
        hasExited ||= event.type === PhysicsEventType.Exit;
      }
    }
    return { flying, bounces, hasExited };
  }

  it('a hard rulo cross from the side goes out over a side wall after its bounce (por 3)', () => {
    const { flying, bounces, hasExited } = fly(rulo, [2, 12, 1.4], 9.8, 1);
    expect(hasExited).toBe(true);
    expect(bounces).toHaveLength(1);
    expect(flying.z).toBeGreaterThan(sideWallHeight);
  });

  it('a soft rulo and a hard one down the middle stay in the court', () => {
    for (const shot of [fly(rulo, [2, 12, 1.4], 9.8, 0.5), fly(rulo, [5, 12, 1.4], 5, 1)]) {
      expect(shot.hasExited || shot.flying.isOut).toBe(false);
    }
  });

  it('a hard por 4 from the net kicks up out over the back wall after its bounce', () => {
    const { flying, bounces } = fly(porCuatro.trajectory, [5, netY + 1.5, 1.4], 5, 1);
    expect(bounces).toHaveLength(1);
    expect(flying.isOut).toBe(true);
    expect(flying.z).toBeGreaterThan(backWallHeight);
    expect(flying.y).toBeLessThan(1);
  });

  it('a soft por 4 stays in the court', () => {
    const { flying } = fly(porCuatro.trajectory, [5, netY + 1.5, 1.4], 5, 0.2);
    expect(flying.isOut).toBe(false);
  });

  it('a víbora kicks out toward the side it flies to on its bounce', () => {
    const { flying } = fly(vibora.trajectory, [5, 14, 1.35], 7, 0.3);
    const straight = fly(bandeja, [5, 14, 1.35], 7, 0.3).flying;
    expect(flying.x).toBeGreaterThan(straight.x);
  });

  it('a dejada from the service line lands just past the net and dies there', () => {
    const { bounces } = fly(dejada, [5, 15, 0.8], 5, 0.2);
    expect(bounces[0].y).toBeLessThan(netY);
    expect(netY - bounces[0].y).toBeLessThan(4);
  });
});

describe('humanHit', () => {
  it('plays the stroke of the keys held as hit was released, though they are let go by the contact', () => {
    startMatch(GameMode.Singles, false);
    const [player] = matchState.players;
    if (!player.controls) {
      throw new Error('the human plays first');
    }
    player.swingKeys = { stroke: StrokeKind.Slice, arc: -1 };
    Object.assign(ball, { x: player.x, y: player.y, z: 0.5, velocityX: 0, velocityY: 3 });
    rallyState.bounces = 1;
    humanHit(player);
    expect(rallyState.lastShotStyle).toBe(SwingStyle.Chiquita);
  });
});

describe('hitStopOf', () => {
  it('a smash and a rulo stop the game briefly, a bandeja does not', () => {
    expect(hitStopOf(SwingStyle.Smash, null)).toBe(heavyHitStop);
    expect(hitStopOf(SwingStyle.Rulo, null)).toBe(heavyHitStop);
    expect(hitStopOf(SwingStyle.Bandeja, null)).toBe(0);
    expect(hitStopOf(SwingStyle.Ground, null)).toBe(0);
  });

  it('a power shot stops it longer than a smash', () => {
    expect(hitStopOf(SwingStyle.Smash, Ability.PowerShot)).toBe(powerShot.hitStop);
  });
});
