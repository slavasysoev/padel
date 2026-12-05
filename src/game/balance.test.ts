import { describe, expect, it } from 'vitest';
import { playBotMatch } from './balance.js';
import { matchState } from './state.js';
import { Ability } from './types.js';

describe('playBotMatch', () => {
  it('plays a singles match of bots to the end with the dealt abilities', () => {
    const winner = playBotMatch([Ability.PowerShot, Ability.Dash]);
    expect([0, 1]).toContain(winner);
    expect(matchState.players.map((player) => player.ability)).toEqual([
      Ability.PowerShot,
      Ability.Dash,
    ]);
  });
});
