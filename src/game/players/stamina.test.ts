import { beforeEach, describe, expect, it } from 'vitest';
import { stamina } from '../../config/players.js';
import { speedScaleOf } from '../abilities/abilities.js';
import { startMatch } from '../match/match.js';
import { recoverStamina, spendStamina, staminaErrorScale } from './stamina.js';
import { matchState } from '../state.js';
import { GameMode, type Player } from '../types.js';

let player: Player;

describe('stamina', () => {
  beforeEach(() => {
    startMatch(GameMode.DoublesWithBot, true);
    player = matchState.players[0];
  });

  it('stays within 0 and 1', () => {
    spendStamina(player, 2);
    expect(player.stamina).toBe(0);
    recoverStamina(2);
    expect(player.stamina).toBe(1);
  });

  it('costs nothing while above the tired mark', () => {
    spendStamina(player, 1 - stamina.tiredBelow);
    expect(speedScaleOf(player)).toBe(1);
    expect(staminaErrorScale(player)).toBe(1);
  });

  it('spent, slows the player and spreads the shots', () => {
    spendStamina(player, 1);
    expect(speedScaleOf(player)).toBeCloseTo(stamina.minSpeedScale);
    expect(staminaErrorScale(player)).toBeCloseTo(stamina.maxErrorScale);
  });
});
