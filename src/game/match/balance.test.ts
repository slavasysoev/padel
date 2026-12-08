import { describe, expect, it } from 'vitest';
import { playBotSet } from './balance.js';
import { matchState } from '../state.js';
import { Ability } from '../types.js';

describe('playBotSet', () => {
  it('plays a singles set of bots to the end with the dealt abilities', () => {
    const dealt = [[Ability.PowerShot, Ability.Dash, Ability.Stomp], [Ability.Shield]];
    const winner = playBotSet(dealt);
    expect([0, 1]).toContain(winner);
    expect(
      matchState.players.map(({ abilities }) => abilities.map(({ ability }) => ability)),
    ).toEqual(dealt);
  });
});
