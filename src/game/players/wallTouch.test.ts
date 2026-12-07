import { beforeEach, describe, expect, it } from 'vitest';
import { courtLength } from '../../config/court.js';
import { wallMargin, wallTouch } from '../../config/players.js';
import { paneAt, renewAllGlass } from '../ball/glass.js';
import { startMatch } from '../match/match.js';
import { clampToHalf } from './players.js';
import { matchState } from '../state.js';
import { CourtWall, GameMode, Phase, type Player } from '../types.js';

let player: Player;
const nearY = courtLength - wallMargin;

/** Runs the player back past where the near wall stops them, at `speed` m/s. */
function runIntoNearWall(speed: number): void {
  player.x = 5;
  player.y = nearY + 0.1;
  player.velocityY = speed;
  clampToHalf(player, { x: 5, y: nearY });
}

describe('running into a wall', () => {
  beforeEach(() => {
    startMatch(GameMode.DoublesWithBot, true);
    renewAllGlass();
    matchState.phase = Phase.Rally;
    player = matchState.players[0];
    player.wallTouchRemaining = 0;
  });

  it('stops the player, who braces against the shaking glass', () => {
    runIntoNearWall(wallTouch.minSpeed + 1);
    expect(player.y).toBe(nearY);
    expect(player.velocityY).toBe(0);
    expect(player.wallTouched).toBe(CourtWall.Near);
    expect(player.wallTouchRemaining).toBe(wallTouch.time);
    expect(paneAt(CourtWall.Near, 5)?.trembleRemaining).toBeGreaterThan(0);
  });

  it('slowly only stops them', () => {
    runIntoNearWall(wallTouch.minSpeed - 1);
    expect(player.velocityY).toBe(0);
    expect(player.wallTouchRemaining).toBe(0);
  });

  it('where the glass is broken has nothing to brace against', () => {
    const pane = paneAt(CourtWall.Near, 5);
    if (pane) {
      pane.isBroken = true;
    }
    runIntoNearWall(wallTouch.minSpeed + 1);
    expect(player.wallTouchRemaining).toBe(0);
  });
});
