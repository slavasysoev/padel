import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dive, pairMoment } from '../../config/players.js';
import { timing } from '../../config/rules.js';
import { distanceFrom } from '../geometry.js';
import { buildPlayers } from '../match/roster.js';
import { displayState, matchState, teamPlayers } from '../state.js';
import { GameMode, Phase, type Player, Team } from '../types.js';
import { separatePartners } from './bump.js';
import { isAtMoment, planPairMoments } from './pairMoments.js';
import { updatePlayer } from './players.js';
import { Reaction, reactionOf } from './reactions.js';

const frame = 1 / 60;
let first: Player;
let second: Player;

beforeEach(() => {
  matchState.players = buildPlayers(GameMode.DoublesWithBot, false);
  [first, second] = teamPlayers(Team.First);
  Object.assign(first, { x: 4, y: 14 });
  Object.assign(second, { x: 7, y: 14.5 });
  matchState.phase = Phase.PointOver;
  matchState.pendingResult = { kind: 'point', winner: Team.First };
  matchState.pointPauseRemaining = timing.pointPause;
  displayState.pointWinsGame = false;
});

afterEach(() => {
  vi.restoreAllMocks();
  displayState.pairMoments.clear();
});

function play(duration: number): void {
  for (let time = 0; time < duration; time += frame) {
    matchState.pointPauseRemaining -= frame;
    for (const player of matchState.players) {
      updatePlayer(player, frame);
    }
    separatePartners(frame);
  }
}

describe('a hand up from the floor', () => {
  beforeEach(() => {
    Object.assign(first, { lieRemaining: dive.riseTime / 2, fallDirectionX: 1, fallDirectionY: 0 });
    planPairMoments(Team.First);
  });

  it('the partner goes to help, the one on the floor waits for them, then gets up', () => {
    expect(reactionOf(second, Team.First)).toBe(Reaction.HelpUp);
    play(dive.riseTime / 2 + 2 * frame);
    expect(first.lieRemaining).toBeGreaterThan(0);
    play(pairMoment.helpWait + dive.riseTime);
    expect(first.lieRemaining).toBe(0);
    expect(isAtMoment(second)).toBe(true);
  });

  it('not from a partner too far, nor from one who distrusts them', () => {
    second.y = first.y + pairMoment.maxDistance + 1;
    planPairMoments(Team.First);
    expect(displayState.pairMoments.size).toBe(0);
    second.y = first.y;
    first.trust = 0;
    planPairMoments(Team.First);
    expect(displayState.pairMoments.size).toBe(0);
  });
});

describe('joy over a game won', () => {
  it('the winners come together without knocking into each other', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    displayState.pointWinsGame = true;
    planPairMoments(Team.First);
    expect(reactionOf(first, Team.First)).toBe(reactionOf(second, Team.First));
    play(1.2);
    expect([first, second].every(isAtMoment)).toBe(true);
    expect(distanceFrom(first, second.x, second.y)).toBeLessThan(0.7);
    expect([first.bumpRemaining, second.bumpRemaining]).toEqual([0, 0]);
  });

  it('not over a mere point', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    planPairMoments(Team.First);
    expect(displayState.pairMoments.size).toBe(0);
  });
});
