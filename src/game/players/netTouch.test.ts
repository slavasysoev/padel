import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { netY } from '../../config/court.js';
import { netMargin, netTouch } from '../../config/players.js';
import { checkNetTouches } from '../rules/rally.js';
import { makePlayer, updatePlayer } from './players.js';
import { frameOutput, matchState } from '../state.js';
import { GameEventKind, Phase, type Player, Team } from '../types.js';

const frame = 1 / 60;

/** A near-team player dashing straight at the net from just short of it at `speed` m/s; an opponent across it. */
function runAtNet(speed: number): Player {
  const player = makePlayer({
    team: Team.First,
    indexInTeam: 0,
    difficulty: difficulties[0],
    hasPartner: false,
  });
  Object.assign(player, { y: netY + netMargin + 0.01, velocityY: -speed });
  player.effects.dashRemaining = 1;
  matchState.players = [
    player,
    makePlayer({
      team: Team.Second,
      indexInTeam: 0,
      difficulty: difficulties[0],
      hasPartner: false,
    }),
  ];
  updatePlayer(player, frame);
  checkNetTouches();
  return player;
}

describe('touching the net', () => {
  beforeEach(() => {
    frameOutput.events.length = 0;
    matchState.pendingResult = null;
    matchState.phase = Phase.Rally;
  });

  it('a player running into the net in a rally loses the point; the net shakes', () => {
    const player = runAtNet(netTouch.minSpeed + 1);
    expect(matchState.pendingResult).toEqual({ kind: 'point', winner: Team.Second });
    expect(frameOutput.events.map((event) => event.kind)).toEqual([GameEventKind.NetTouch]);
    // The player of the near half pushes the net toward smaller y.
    expect(frameOutput.events[0]).toMatchObject({ impactDirection: -1 });
    expect(player.y).toBe(netY + netMargin);
    expect(player.velocityY).toBe(0);
  });

  it('reaching the net slowly only stops the player', () => {
    const player = runAtNet(netTouch.minSpeed / 2);
    expect(matchState.pendingResult).toBeNull();
    expect(frameOutput.events).toEqual([]);
    expect(player.y).toBe(netY + netMargin);
    expect(player.velocityY).toBe(0);
  });

  it('out of a rally the net shakes but no point is lost', () => {
    matchState.phase = Phase.PointOver;
    runAtNet(netTouch.minSpeed + 1);
    expect(matchState.pendingResult).toBeNull();
    expect(frameOutput.events.map((event) => event.kind)).toEqual([GameEventKind.NetTouch]);
  });
});
