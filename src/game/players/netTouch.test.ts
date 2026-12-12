import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { netY } from '../../config/court.js';
import { netMargin, netTouch } from '../../config/players.js';
import { makePlayer, updatePlayer } from './players.js';
import { displayState, matchState } from '../state.js';
import { ImpactKind, Phase, type Player, Team } from '../types.js';

const frame = 1 / 60;

/** A near-team player dashing straight at the net from just short of it at `speed` m/s; an opponent across it. */
function runAtNet(speed: number): Player {
  const player = makePlayer(Team.First, 0, null, 0, difficulties[0], false);
  Object.assign(player, { y: netY + netMargin + 0.01, velocityY: -speed, dashRemaining: 1 });
  matchState.players = [player, makePlayer(Team.Second, 0, null, 0, difficulties[0], false)];
  updatePlayer(player, frame);
  return player;
}

describe('touching the net', () => {
  beforeEach(() => {
    displayState.impacts.length = 0;
    matchState.pendingResult = null;
    matchState.phase = Phase.Rally;
  });

  it('a player running into the net in a rally loses the point; the net shakes', () => {
    const player = runAtNet(netTouch.minSpeed + 1);
    expect(matchState.pendingResult).toEqual({ kind: 'point', winner: Team.Second });
    expect(displayState.impacts.map((impact) => impact.kind)).toEqual([ImpactKind.NetTouch]);
    // The player of the near half pushes the net toward smaller y.
    expect(displayState.impacts[0].impactDirection).toBe(-1);
    expect(player.y).toBe(netY + netMargin);
    expect(player.velocityY).toBe(0);
  });

  it('reaching the net slowly only stops the player', () => {
    const player = runAtNet(netTouch.minSpeed / 2);
    expect(matchState.pendingResult).toBeNull();
    expect(displayState.impacts).toEqual([]);
    expect(player.y).toBe(netY + netMargin);
    expect(player.velocityY).toBe(0);
  });

  it('out of a rally the net shakes but no point is lost', () => {
    matchState.phase = Phase.PointOver;
    runAtNet(netTouch.minSpeed + 1);
    expect(matchState.pendingResult).toBeNull();
    expect(displayState.impacts.map((impact) => impact.kind)).toEqual([ImpactKind.NetTouch]);
  });
});
