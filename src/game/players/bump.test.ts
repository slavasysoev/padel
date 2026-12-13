import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { bump, dive, knockDown } from '../../config/players.js';
import { bumpShout, clipPartner, separatePartners } from './bump.js';
import { distanceFrom } from '../geometry.js';
import { makePlayer, updatePlayer } from './players.js';
import { displayState, matchState } from '../state.js';
import { GameEventKind, Phase, type Player, Team } from '../types.js';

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

describe('separatePartners', () => {
  beforeEach(() => {
    displayState.events.length = 0;
  });

  it('pushes overlapping partners apart, each by half', () => {
    const [first, second] = makePair(5, 5.2);
    separatePartners(1 / 60);
    expect(distanceFrom(first, second.x, second.y)).toBeCloseTo(bump.bodyDistance);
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
    expect(runner.bumpRemaining).toBe(bump.staggerTime);
    expect(other.bumpRemaining).toBe(bump.staggerTime);
    expect(runner.shout).toBe(bumpShout);
    expect(runner.velocityX).toBeCloseTo((bump.minSpeed + 1) / 2);
    expect(other.velocityX).toBeCloseTo((bump.minSpeed + 1) / 2);
    expect(displayState.events.map((event) => event.kind)).toEqual([GameEventKind.Bump]);
  });

  it('touching slowly only stops them running into each other', () => {
    const [runner, other] = makePair(5, 5.3);
    runner.velocityX = bump.minSpeed / 2;
    separatePartners(1 / 60);
    expect(runner.bumpRemaining).toBe(0);
    expect(other.bumpRemaining).toBe(0);
    expect(runner.velocityX).toBeCloseTo(bump.minSpeed / 4);
    expect(displayState.events).toEqual([]);
  });
});

describe('a dive into the partner', () => {
  const frame = 1 / 60;

  beforeEach(() => {
    matchState.phase = Phase.Rally;
    displayState.events.length = 0;
  });

  /** Dives along x, `way` 1 or −1. */
  function diveAlongX(player: Player, way: number): void {
    const velocityX = (way * dive.distance) / dive.time;
    const direction = { fallDirectionX: way, fallDirectionY: 0 };
    Object.assign(player, { diveRemaining: dive.time, velocityX, ...direction });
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
    expect(partner.isKnockedDown).toBe(true);
    expect(partner.fallDirectionX).toBe(1);
    expect(diver.shout).toBe(bumpShout);
    expect(diver.isOnPartner).toBe(true);
    expect(partner.isOnPartner).toBe(false);
    expect(partner.lieRemaining - diver.lieRemaining).toBeCloseTo(knockDown.lowerDelay);
    play([diver, partner], 1);
    expect([diver.lieRemaining, partner.lieRemaining]).toEqual([0, 0]);
    expect(distanceFrom(diver, partner.x, partner.y)).toBeGreaterThan(bump.bodyDistance * 0.9);
  });

  it('leaves alone a partner it flies away from', () => {
    const [diver, partner] = makePair(5, 4.6);
    diveAlongX(diver, 1);
    play([diver, partner], dive.time);
    expect(partner.lieRemaining).toBe(0);
  });

  it('partners diving into each other end up in a heap', () => {
    const [first, second] = makePair(3.8, 6.2);
    diveAlongX(first, 1);
    diveAlongX(second, -1);
    play([first, second], dive.time + 2 * frame);
    expect(first.x).toBeLessThan(second.x);
    expect([first, second].filter((player) => player.isOnPartner)).toHaveLength(1);
  });

  it('keeps a running partner off the lying body', () => {
    const [lying, runner] = makePair(5, 5.5);
    Object.assign(lying, { lieRemaining: 0.7, fallDirectionX: 1, fallDirectionY: 0 });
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
    expect(partner.bumpRemaining).toBe(bump.staggerTime);
    expect(hitter.bumpRemaining).toBe(0);
    expect(hitter.shout).toBe(bumpShout);
  });

  it('misses a partner further away', () => {
    const [hitter, partner] = makePair(5, 5 + bump.racketDistance * 2);
    expect(clipPartner(hitter)).toBe(false);
    expect(partner.bumpRemaining).toBe(0);
  });
});
