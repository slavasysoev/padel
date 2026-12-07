import { describe, expect, it } from 'vitest';
import { playBotSet } from './balance.js';
import { matchState } from '../state.js';
import { Ability } from '../types.js';

describe('playBotSet', () => {
  it('plays a singles set of bots to the end with the dealt abilities', () => {
    const winner = playBotSet([Ability.PowerShot, Ability.Dash]);
    expect([0, 1]).toContain(winner);
    expect(matchState.players.map((player) => player.ability)).toEqual([
      Ability.PowerShot,
      Ability.Dash,
    ]);
  });
});
