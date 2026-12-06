import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../config/bots.js';
import { courtWidth, netY, sideOpening } from '../config/court.js';
import { besideCourtReach, wallMargin } from '../config/players.js';
import { clampToHalf, makePlayer, updatePlayer } from './players.js';
import { matchState } from './state.js';
import { BotState, Phase, type Player } from './types.js';

/** A near-team bot at (x, y). */
function playerAt(x: number, y: number): Player {
  const player = makePlayer(0, 0, null, 0, difficulties[0], false);
  Object.assign(player, { x, y });
  return player;
}

/** The player moved from where they are to (x, y), then held on their half. */
function stepTo(player: Player, x: number, y: number): void {
  const previous = { x: player.x, y: player.y };
  Object.assign(player, { x, y });
  clampToHalf(player, previous);
}

/** Within the near team's half of the side walls' opening. */
const doorwayY = netY + 0.55;

describe('clampToHalf: the side walls', () => {
  it('a side wall stops the player away from its opening', () => {
    const player = playerAt(wallMargin, 14);
    stepTo(player, -0.2, 14);
    expect(player.x).toBe(wallMargin);
  });

  it('the player passes a side wall through its opening', () => {
    const player = playerAt(wallMargin, doorwayY);
    stepTo(player, -0.2, doorwayY);
    expect(player.x).toBe(-0.2);
  });

  it('beside the court the wall holds the player outside', () => {
    const player = playerAt(courtWidth + 0.5, 14);
    stepTo(player, courtWidth + 0.1, 14);
    expect(player.x).toBe(courtWidth + wallMargin);
  });

  it('in the doorway its edges hold the player', () => {
    const player = playerAt(0, doorwayY);
    stepTo(player, 0, 12);
    expect(player.x).toBe(0);
    expect(player.y).toBeLessThan(netY + sideOpening.halfWidth);
  });

  it('beside the court the player stays short of the stands', () => {
    const player = playerAt(-1, 14);
    stepTo(player, -3, 14);
    expect(player.x).toBe(-besideCourtReach);
  });
});

describe('a bot running to a ball beside the court', () => {
  beforeEach(() => {
    matchState.phase = Phase.Rally;
  });

  it('goes out through the doorway and gets there', () => {
    const player = playerAt(7, 13);
    matchState.players = [player];
    player.botState = BotState.Chase;
    player.chaseTarget = { x: courtWidth + 1, y: 13, z: 1, time: 1, bounces: 1 };
    let minY = Infinity;
    for (let frame = 0; frame < 300; frame++) {
      updatePlayer(player, 1 / 60);
      minY = Math.min(minY, player.y);
    }
    expect(player.x).toBeGreaterThan(courtWidth + wallMargin);
    expect(minY).toBeLessThan(netY + sideOpening.halfWidth);
  });
});
