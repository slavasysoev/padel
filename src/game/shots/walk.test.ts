import { beforeEach, describe, expect, it } from 'vitest';
import { courtWidth } from '../../config/court.js';
import { ballPickup, highFive, serveWalk } from '../../config/players.js';
import { speedOf } from '../geometry.js';
import { buildPlayers } from '../match/roster.js';
import { updateWalk, walkToServe } from './serve.js';
import { ball, displayState, matchState, rallyState, teamPlayers } from '../state.js';
import { GameMode, ImpactKind, Phase, Team } from '../types.js';

const frame = 1 / 60;

/** Walks until the serve starts; how long it took, s. */
function walkToTheEnd(): number {
  let elapsed = 0;
  while (matchState.phase === Phase.Walk && elapsed < 2 * serveWalk.maxTime) {
    updateWalk(frame, false);
    elapsed += frame;
  }
  return elapsed;
}

beforeEach(() => {
  matchState.players = buildPlayers(GameMode.DoublesWithBot, false);
  matchState.points = [0, 0];
});

describe('the walk to the serve', () => {
  it('the ball rolls to the server and is picked up, but for the second serve', () => {
    matchState.faults = 0;
    matchState.phase = Phase.PointOver;
    Object.assign(ball, { x: 2, y: 4 });
    walkToServe();
    updateWalk(frame, false);
    expect(ball.z).toBe(0);
    expect(rallyState.ballPickup).not.toBeNull();
    walkToTheEnd();
    expect(rallyState.ballPickup).toBeNull();
    matchState.faults = 1;
    walkToServe();
    expect(rallyState.ballPickup).toBeNull();
    matchState.faults = 0;
  });

  it('takes everyone to their places, from beside the court too', () => {
    walkToServe();
    for (const [player, place] of rallyState.servePlaces) {
      player.x = courtWidth + 1;
      player.y = place.y;
    }
    expect(walkToTheEnd()).toBeLessThanOrEqual(serveWalk.maxTime + ballPickup.time + 2 * frame);
    expect(matchState.phase).toBe(Phase.Serve);
    for (const [player, place] of rallyState.servePlaces) {
      expect(player.x).toBeCloseTo(place.x);
      expect(player.y).toBeCloseTo(place.y);
    }
  });

  it.each([1, 6])('is a steady run, %d m from the places', (distance) => {
    walkToServe();
    for (const [player, place] of rallyState.servePlaces) {
      // Aslant, so that the speed is split between the axes.
      player.x = place.x + (place.x < courtWidth / 2 ? 0.6 : -0.6) * distance;
      player.y = place.y + (player.team === Team.First ? -0.1 : 0.1) * distance;
    }
    // The first frame sets off; the last one stops.
    updateWalk(frame, false);
    const isFast = matchState.players.map((player) => player.sprintElapsed > 0);
    updateWalk(frame, false);
    while (matchState.players.every((player) => player.isMoving)) {
      expect(matchState.players.map((player) => player.isBraking)).not.toContain(true);
      expect(matchState.players.map((player) => player.sprintElapsed > 0)).toEqual(isFast);
      updateWalk(frame, false);
    }
  });

  it('keeps the speed when the frames are uneven', () => {
    walkToServe();
    for (const [player, place] of rallyState.servePlaces) {
      player.x = place.x + (place.x < courtWidth / 2 ? 4 : -4);
      player.y = place.y;
    }
    updateWalk(frame, false);
    const speeds = matchState.players.map(speedOf);
    for (let step = 0; rallyState.walkElapsed < serveWalk.arriveTime - 0.1; step++) {
      updateWalk(frame * (step % 2 === 0 ? 0.7 : 1.3), false);
      expect(matchState.players.map(speedOf)).toEqual(speeds);
    }
  });

  it('brings the partners together for a high five, then on to their places', () => {
    walkToServe(true);
    let clapped = 0;
    while (rallyState.highFive) {
      updateWalk(frame, false);
      if (displayState.impacts.some((impact) => impact.kind === ImpactKind.HighFive)) {
        const [first, second] = teamPlayers(Team.First);
        const gap = Math.abs(first.x - second.x);
        expect(Math.abs(gap - highFive.distance)).toBeLessThanOrEqual(2 * serveWalk.arriveDistance);
        clapped++;
        displayState.impacts.length = 0;
      }
    }
    expect(clapped).toBe(1);
    expect(matchState.phase).toBe(Phase.Walk);
    walkToTheEnd();
    for (const [player, place] of rallyState.servePlaces) {
      expect(player.x).toBeCloseTo(place.x);
      expect(player.y).toBeCloseTo(place.y);
    }
  });

  it('has no high five for a pair that distrusts one of its own', () => {
    teamPlayers(Team.First)[0].trust = 0;
    walkToServe(true);
    expect([...(rallyState.highFive?.spots.keys() ?? [])]).toEqual(
      expect.arrayContaining(teamPlayers(Team.Second)),
    );
    expect(rallyState.highFive?.spots.size).toBe(2);
  });

  it('can be skipped', () => {
    walkToServe();
    updateWalk(frame, true);
    expect(matchState.phase).toBe(Phase.Serve);
  });
});
