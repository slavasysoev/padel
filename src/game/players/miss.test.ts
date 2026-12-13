import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { missTime, swingTime } from '../../config/players.js';
import { humanControls } from '../../input/controls.js';
import { makePlayer, updatePlayer } from './players.js';
import { matchState } from '../state.js';
import { Phase, type Player, Team } from '../types.js';

const frame = 1 / 60;

/** A human's swing run to its end. */
function swung(swingHasHit: boolean): Player {
  const player = makePlayer({
    team: Team.First,
    indexInTeam: 0,
    difficulty: difficulties[0],
    hasPartner: false,
    human: { controls: humanControls, number: 1 },
  });
  Object.assign(player, { x: 5, y: 15, swingRemaining: swingTime, swingHasHit });
  matchState.players = [player];
  while (player.swingRemaining > 0) {
    updatePlayer(player, frame);
  }
  return player;
}

describe('a swing', () => {
  beforeEach(() => {
    matchState.phase = Phase.Rally;
  });

  it('that never met the ball is a miss, over in a while', () => {
    const player = swung(false);
    expect(player.missRemaining).toBe(missTime);
    updatePlayer(player, missTime);
    expect(player.missRemaining).toBe(0);
  });

  it('that hit the ball is not', () => {
    expect(swung(true).missRemaining).toBe(0);
  });
});
