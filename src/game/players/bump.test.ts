import { distanceBetween } from '../../utils/geometry.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { bump, dive, knockDown } from '../../config/players.js';
import { bumpShout, clipPartner, separatePartners } from './bump.js';
import { makePlayer, updatePlayer } from './players.js';
import { frameOutput, matchState } from '../state.js';
import { GameEventKind, Phase, type Player, Team, PoseKind, type PoseOf } from '../types.js';

/** A pair of bots of the near team, side by side at y = 15. */
function makePair(firstX: number, secondX: number): [Player, Player] {
  const first = makePlayer({
    team: Team.First,
    indexInTeam: 0,
    difficulty: difficulties[0],
    hasPartner: true,
  });
  const second = makePlayer({
    team: Team.First,
    indexInTeam: 1,
    difficulty: difficulties[0],
    hasPartner: true,
  });
  Object.assign(first, { x: firstX, y: 15 });
  Object.assign(second, { x: secondX, y: 15 });
  matchState.players = [first, second];
  return [first, second];
}

const upright = { kind: PoseKind.Upright };
const staggered = { kind: PoseKind.Bump, remaining: bump.staggerTime };

function lieOf(player: Player): PoseOf<typeof PoseKind.Lie> {
  if (player.pose.kind !== PoseKind.Lie) {
    throw new Error(`${player.pose.kind}, not lying`);
  }
  return player.pose;
}

describe('separatePartners', () => {
  beforeEach(() => {
    frameOutput.events.length = 0;
  });

  it('pushes overlapping partners apart, each by half', () => {
    const [first, second] = makePair(5, 5.2);
    separatePartners(1 / 60);
    expect(distanceBetween(first, second)).toBeCloseTo(bump.bodyDistance);
    expect((first.x + second.x) / 2).toBeCloseTo(5.1);
  });

  it('leaves partners apart alone', () => {
    const [first, second] = makePair(3, 7);
    separatePartners(1 / 60);
    expect([first.x, second.x]).toEqual([3, 7]);
  });

  it('a partner running into the other fast bumps them both; the runner apologizes', () => {
    const [runner, other] = makePair(5, 5.3);
    runner.velocityX = bump.minSpeed + 1;
    separatePartners(1 / 60);
    expect(runner.pose).toEqual(staggered);
    expect(other.pose).toEqual(staggered);
    expect(runner.shout).toBe(bumpShout);
    expect(runner.velocityX).toBeCloseTo((bump.minSpeed + 1) / 2);
    expect(other.velocityX).toBeCloseTo((bump.minSpeed + 1) / 2);
    expect(frameOutput.events.map((event) => event.kind)).toEqual([GameEventKind.Bump]);
  });

  it('touching slowly only stops them running into each other', () => {
    const [runner, other] = makePair(5, 5.3);
    runner.velocityX = bump.minSpeed / 2;
    separatePartners(1 / 60);
    expect(runner.pose).toEqual(upright);
    expect(other.pose).toEqual(upright);
    expect(runner.velocityX).toBeCloseTo(bump.minSpeed / 4);
    expect(frameOutput.events).toEqual([]);
  });
});

describe('a dive into the partner', () => {
  const frame = 1 / 60;

  beforeEach(() => {
    matchState.phase = Phase.Rally;
    frameOutput.events.length = 0;
  });

  /** Dives along x, `way` 1 or −1. */
  function diveAlongX(player: Player, way: number): void {
    player.velocityX = (way * dive.distance) / dive.time;
    player.pose = { kind: PoseKind.Dive, remaining: dive.time, direction: { x: way, y: 0 } };
  }

  function play(pair: Player[], duration: number): void {
    for (let time = 0; time < duration; time += frame) {
      for (const player of pair) {
        player.homeX = player.x;
        player.homeY = player.y;
        updatePlayer(player, frame);
      }
      separatePartners(frame);
    }
  }

  it('knocks them down the way it flew; the diver lies on top and gets up first', () => {
    const [diver, partner] = makePair(4, 5.5);
    diveAlongX(diver, 1);
    play([diver, partner], dive.time + 2 * frame);
    expect(partner.pose).toMatchObject({ isKnockedDown: true, direction: { x: 1 } });
    expect(diver.shout).toBe(bumpShout);
    expect(lieOf(diver).isOnPartner).toBe(true);
    expect(lieOf(partner).isOnPartner).toBe(false);
    expect(lieOf(partner).remaining - lieOf(diver).remaining).toBeCloseTo(knockDown.lowerDelay);
    play([diver, partner], 1);
    expect([diver.pose, partner.pose]).toEqual([upright, upright]);
    expect(distanceBetween(diver, partner)).toBeGreaterThan(bump.bodyDistance * 0.9);
  });

  it('leaves alone a partner it flies away from', () => {
    const [diver, partner] = makePair(5, 4.6);
    diveAlongX(diver, 1);
    play([diver, partner], dive.time);
    expect(partner.pose.kind).not.toBe(PoseKind.Lie);
  });

  it('partners diving into each other end up in a heap', () => {
    const [first, second] = makePair(3.8, 6.2);
    diveAlongX(first, 1);
    diveAlongX(second, -1);
    play([first, second], dive.time + 2 * frame);
    expect(first.x).toBeLessThan(second.x);
    expect([first, second].filter((player) => lieOf(player).isOnPartner)).toHaveLength(1);
  });

  it('keeps a running partner off the lying body', () => {
    const [lying, runner] = makePair(5, 5.5);
    lying.pose = {
      kind: PoseKind.Lie,
      remaining: 0.7,
      elapsed: 0,
      direction: { x: 1, y: 0 },
      isKnockedDown: false,
      isOnPartner: false,
    };
    Object.assign(runner, { y: 15.45, velocityY: -4 });
    separatePartners(frame);
    expect(runner.y).toBeGreaterThan(15.45);
    expect(runner.velocityY).toBeCloseTo(0);
    expect([lying.x, lying.y]).toEqual([5, 15]);
  });
});

describe('clipPartner', () => {
  it('the racket clips a partner standing too close: they stagger', () => {
    const [hitter, partner] = makePair(5, 5 + bump.racketDistance / 2);
    expect(clipPartner(hitter)).toBe(true);
    expect(partner.pose).toEqual(staggered);
    expect(hitter.pose).toEqual(upright);
    expect(hitter.shout).toBe(bumpShout);
  });

  it('misses a partner further away', () => {
    const [hitter, partner] = makePair(5, 5 + bump.racketDistance * 2);
    expect(clipPartner(hitter)).toBe(false);
    expect(partner.pose).toEqual(upright);
  });
});
