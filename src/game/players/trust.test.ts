import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { habit, nerves, trust } from '../../config/bots.js';
import { centerX, courtWidth } from '../../config/court.js';
import { bodyHit } from '../../config/players.js';
import { planReturn } from './bots.js';
import { yFromNet } from '../courtGeometry.js';
import { updatePlayer } from './players.js';
import { endPoint, checkNetTouches } from '../rules/rally.js';
import { touchNet } from './bounds.js';
import { registerHit } from '../rules/registerHit.js';
import { callShout, leaveShout } from './shout.js';
import { buildPlayers } from '../match/roster.js';
import { chooseShot, type ShotOption } from './shotChoice.js';
import { checkHits } from '../shots/hits.js';
import { ball, matchState, rallyState, teamPlayers, serveState } from '../state.js';
import { PointKind } from '../rules/stats.js';
import { distrustOf, nervesScale, zoneShiftOf } from './trust.js';
import {
  Ability,
  BotState,
  type BotPlayer,
  GameMode,
  type HumanPlayer,
  Phase,
  type Player,
  StrokeKind,
  Team,
  isHuman,
  idleHumanInput,
} from '../types.js';

/** The human on the high-x side, the bot partner on the low one, and the bot opponents. */
let human: HumanPlayer;
let partner: Player;
let rivals: BotPlayer[];

beforeEach(() => {
  matchState.players = buildPlayers(GameMode.DoublesWithBot, false);
  matchState.isDemo = true;
  matchState.phase = Phase.Rally;
  matchState.points = [0, 0];
  matchState.games = [0, 0];
  matchState.setScores = [];
  const [first, second] = teamPlayers(Team.First);
  if (!isHuman(first)) {
    throw new Error('the human plays first');
  }
  [human, partner] = [first, second];
  rivals = teamPlayers(Team.Second).filter((player) => !isHuman(player));
  Object.assign(human, { x: 7.5, homeX: 7.5, y: yFromNet(Team.First, 5.5) });
  Object.assign(partner, { x: 2.5, homeX: 2.5, y: yFromNet(Team.First, 5.5) });
  registerHit(Team.Second, false, rivals[0]);
});

afterEach(() => {
  human.input = idleHumanInput;
});

/** A ball coming to the first team a metre into the human's side. */
function sendBall(): void {
  Object.assign(ball, {
    x: centerX + 1,
    y: yFromNet(Team.First, 1),
    z: 1.5,
    velocityX: 0,
    velocityY: 5,
    velocityZ: 2,
    spin: 0,
    kick: 0,
    isOut: false,
  });
}

describe('trust after a point', () => {
  it('falls for the last hitter giving it away', () => {
    registerHit(Team.First, false, human);
    endPoint(Team.Second, 'NET');
    expect(human.trust).toBeCloseTo(1 + trust.error);
    expect(partner.trust).toBe(1);
  });

  it('rises for the winner and falls for the one who missed the ball', () => {
    rivals[0].trust = 0.5;
    rallyState.receiver = human;
    endPoint(Team.Second, 'TWO BOUNCES', PointKind.Winner);
    expect(rivals[0].trust).toBeCloseTo(0.5 + trust.recovery + trust.return + trust.winner);
    expect(human.trust).toBeCloseTo(1 + trust.missed);
  });

  it('blames the one who touched the net, not the last hitter', () => {
    touchNet(partner, 3);
    checkNetTouches();
    expect(partner.trust).toBeCloseTo(1 + trust.error);
    expect(rivals[0].trust).toBe(1);
  });

  it('stays within 0 and 1', () => {
    human.trust = 0;
    registerHit(Team.First, false, human);
    endPoint(Team.Second, 'NET');
    expect(human.trust).toBe(0);
    expect(partner.trust).toBe(1);
  });

  it('is distrust only well below the partner', () => {
    human.trust = partner.trust = 0.3;
    expect(distrustOf(human)).toBe(0);
    partner.trust = 1;
    human.trust = 0;
    expect(distrustOf(human)).toBe(1);
    expect(distrustOf(partner)).toBe(0);
  });
});

describe('trust against an ability', () => {
  beforeEach(() => {
    human.trust = 0.5;
    rallyState.lastShotAbility = Ability.PowerShot;
  });

  it('falls less for missing the ball', () => {
    rallyState.receiver = human;
    endPoint(Team.Second, 'TWO BOUNCES', PointKind.Winner);
    expect(human.trust).toBeCloseTo(0.5 + trust.recovery + trust.missed * trust.abilityScale);
  });

  it('falls less for giving the point away returning it', () => {
    registerHit(Team.First, false, human);
    endPoint(Team.Second, 'NET');
    expect(human.trust).toBeCloseTo(0.5 + trust.recovery + trust.error * trust.abilityScale);
  });

  it('rises more for a return that gets through', () => {
    registerHit(Team.First, false, human);
    registerHit(Team.Second, false, rivals[0]);
    expect(human.trust).toBeCloseTo(0.5 + trust.hardReturn);
  });

  it('rises a little for an ordinary return', () => {
    rallyState.lastShotAbility = null;
    registerHit(Team.First, false, human);
    registerHit(Team.Second, false, rivals[0]);
    expect(human.trust).toBeCloseTo(0.5 + trust.return);
  });
});

describe('a distrusted player', () => {
  it('loses a ball on their side to the bot partner, who calls it', () => {
    sendBall();
    planReturn();
    expect(rallyState.receiver).toBe(human);
    human.trust = 0;
    matchState.time += 1;
    planReturn();
    expect(rallyState.receiver).toBe(partner);
    expect(partner.shout).toBe(callShout);
  });

  it('keeps the serve served to them', () => {
    human.trust = 0;
    registerHit(Team.Second, true, rivals[0]);
    serveState.box = { minX: centerX, maxX: courtWidth };
    sendBall();
    planReturn();
    expect(rallyState.receiver).toBe(human);
  });

  it.each([
    [0.26, 4],
    [0, 5],
  ])('trusted %d, loses %d m of their side', (left, shift) => {
    human.trust = left;
    expect(zoneShiftOf(Team.First)).toBe(shift);
  });

  it("doesn't make a human cover for a bot", () => {
    partner.trust = 0;
    expect(zoneShiftOf(Team.First)).toBe(0);
  });

  it('is aimed at by the opponents', () => {
    const drive: ShotOption = { stroke: StrokeKind.Drive, arc: 0, depths: [7], trait: null };
    const from = { ...ball, x: centerX, y: yFromNet(Team.Second, 7), z: 1 };
    const share = (): number => {
      const rolls = 200;
      let hits = 0;
      for (let roll = 0; roll < rolls; roll++) {
        hits += chooseShot(rivals[0], from, [drive], 0.5).plan.aimX > centerX ? 1 : 0;
      }
      return hits / rolls;
    };
    const before = share();
    human.trust = 0;
    expect(share()).toBeGreaterThan(before + 0.3);
  });
});

describe('a ball its owner is late for', () => {
  beforeEach(() => {
    sendBall();
    Object.assign(human, { x: courtWidth - 0.5, y: yFromNet(Team.First, 9.5) });
    human.skill.speed = 0.5;
    Object.assign(partner, { x: centerX - 0.5, y: yFromNet(Team.First, 5) });
  });

  it('is taken by the bot partner who gets to it, who calls it', () => {
    matchState.time += 1;
    planReturn();
    expect(rallyState.receiver).toBe(partner);
    expect(partner.shout).toBe(callShout);
  });

  it('stays theirs if the partner is late too', () => {
    Object.assign(partner, { x: 0.5, y: yFromNet(Team.First, 9.5) });
    partner.skill.speed = 0.5;
    planReturn();
    expect(rallyState.receiver).toBe(human);
  });

  it('is not left to a human', () => {
    ball.x = centerX - 1;
    Object.assign(partner, { x: 0.5, y: yFromNet(Team.First, 9.5) });
    partner.skill.speed = 0.5;
    Object.assign(human, { x: centerX + 0.5, y: yFromNet(Team.First, 5) });
    human.skill.speed = 5;
    planReturn();
    expect(rallyState.receiver).toBe(partner);
  });
});

describe('the call of a human', () => {
  function call(): void {
    human.input = { ...idleHumanInput, isCallTapped: true };
    planReturn();
    human.input = idleHumanInput;
  }

  it('leaves their ball to the partner, and takes it back', () => {
    sendBall();
    call();
    expect(rallyState.receiver).toBe(partner);
    expect(human.shout).toBe(leaveShout);
    planReturn();
    expect(rallyState.receiver).toBe(partner);
    call();
    expect(rallyState.receiver).toBe(human);
    expect(human.shout).toBe(callShout);
  });

  it('is over at the next hit', () => {
    sendBall();
    call();
    registerHit(Team.Second, false, rivals[0]);
    expect(rallyState.calledReceiver).toBeNull();
  });

  it('keeps the bot partner off the ball', () => {
    Object.assign(ball, { x: partner.x + 0.6, y: partner.y, z: bodyHit.height + 0.1 });
    Object.assign(ball, { velocityX: 0, velocityY: 1, velocityZ: 0, isOut: false });
    partner.y = ball.y = yFromNet(Team.First, 2);
    rallyState.returningTeam = Team.First;
    rallyState.calledReceiver = human;
    checkHits();
    expect(rallyState.lastHitTeam).toBe(Team.Second);
    rallyState.calledReceiver = null;
    checkHits();
    expect(rallyState.lastHitTeam).toBe(Team.First);
  });
});

describe('the aim habit', () => {
  it('moves toward the side a human hits to', () => {
    Object.assign(ball, { x: human.x, y: human.y, z: 1, velocityX: 0, velocityY: 3, isOut: false });
    Object.assign(human, { swingRemaining: 0.2, swingHasHit: false, aimSide: 1 });
    rallyState.bounces = 1;
    checkHits();
    expect(human.aimHabit).toBeCloseTo(habit.learnRate);
  });

  it.each([-1, 1])('draws a waiting opponent to its side (%d)', (side) => {
    const rival = rivals[0];
    Object.assign(rival, { x: rival.homeX, botState: BotState.Home });
    ball.x = centerX;
    human.aimHabit = side;
    rallyState.receiver = human;
    updatePlayer(rival, 0.1);
    expect(Math.sign(rival.velocityX)).toBe(side);
  });
});

describe('nerves', () => {
  it('are worst at a match point', () => {
    matchState.setScores = [[6, 0]];
    matchState.games = [5, 0];
    matchState.points = [3, 0];
    expect(nervesScale(partner)).toBeCloseTo(1 + nerves.matchPoint);
  });

  it('spread the shots at a game point, more for a shaky bot', () => {
    expect(nervesScale(partner)).toBe(1);
    matchState.points = [3, 0];
    expect(nervesScale(partner)).toBeCloseTo(1 + nerves.gamePoint);
    partner.trust = 0;
    expect(nervesScale(partner)).toBeCloseTo(1 + 2 * nerves.gamePoint);
  });
});
