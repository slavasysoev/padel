import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { bump } from '../../config/players.js';
import { bumpShout, clipPartner, separatePartners } from './bump.js';
import { distanceFrom } from '../geometry.js';
import { makePlayer } from './players.js';
import { displayState, matchState } from '../state.js';
import { ImpactKind, type Player, Team } from '../types.js';

/** A pair of bots of the near team, side by side at y = 15. */
function makePair(firstX: number, secondX: number): [Player, Player] {
  const first = makePlayer(Team.First, 0, null, 0, difficulties[0], true);
  const second = makePlayer(Team.First, 1, null, 0, difficulties[0], true);
  Object.assign(first, { x: firstX, y: 15 });
  Object.assign(second, { x: secondX, y: 15 });
  matchState.players = [first, second];
  return [first, second];
}

describe('separatePartners', () => {
  beforeEach(() => {
    displayState.impacts.length = 0;
  });

  it('pushes overlapping partners apart, each by half', () => {
    const [first, second] = makePair(5, 5.2);
    separatePartners();
    expect(distanceFrom(first, second.x, second.y)).toBeCloseTo(bump.bodyDistance);
    expect((first.x + second.x) / 2).toBeCloseTo(5.1);
  });

  it('leaves partners apart alone', () => {
    const [first, second] = makePair(3, 7);
    separatePartners();
    expect([first.x, second.x]).toEqual([3, 7]);
  });

  it('a partner running into the other fast bumps them both; the runner apologizes', () => {
    const [runner, other] = makePair(5, 5.3);
    runner.velocityX = bump.minSpeed + 1;
    separatePartners();
    expect(runner.bumpRemaining).toBe(bump.staggerTime);
    expect(other.bumpRemaining).toBe(bump.staggerTime);
    expect(runner.shout).toBe(bumpShout);
    expect(runner.velocityX).toBeCloseTo((bump.minSpeed + 1) / 2);
    expect(other.velocityX).toBeCloseTo((bump.minSpeed + 1) / 2);
    expect(displayState.impacts.map((impact) => impact.kind)).toEqual([ImpactKind.Bump]);
  });

  it('touching slowly only stops them running into each other', () => {
    const [runner, other] = makePair(5, 5.3);
    runner.velocityX = bump.minSpeed / 2;
    separatePartners();
    expect(runner.bumpRemaining).toBe(0);
    expect(other.bumpRemaining).toBe(0);
    expect(runner.velocityX).toBeCloseTo(bump.minSpeed / 4);
    expect(displayState.impacts).toEqual([]);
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
