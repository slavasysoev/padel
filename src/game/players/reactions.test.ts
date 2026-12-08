import { beforeEach, describe, expect, it } from 'vitest';
import { celebration } from '../../config/players.js';
import { Reaction, reactionOf } from './reactions.js';
import { buildPlayers } from '../match/roster.js';
import { displayState, matchState, rallyState, teamPlayers } from '../state.js';
import { GameMode, Team, UmpireSignal } from '../types.js';

/** What the player of `indexInTeam` of the losing first team does, over every variant. */
function lossesOf(indexInTeam: number): Set<Reaction> {
  const player = teamPlayers(Team.First)[indexInTeam];
  const seen = new Set<Reaction>();
  for (let variant = 0; variant < celebration.reactionVariants; variant++) {
    displayState.reactionVariant = variant;
    seen.add(reactionOf(player, Team.Second));
  }
  return seen;
}

beforeEach(() => {
  matchState.players = buildPlayers(GameMode.DoublesWithBot, false);
  displayState.pointIsOwnError = false;
  displayState.pointWinsGame = false;
  displayState.umpireSignal = null;
  rallyState.lastHitter = teamPlayers(Team.First)[0];
  rallyState.hits = 1;
});

describe('reactionOf', () => {
  it('the one at fault blames themselves, the partner mostly consoles', () => {
    displayState.pointIsOwnError = true;
    expect(lossesOf(0)).toEqual(
      new Set([Reaction.Despair, Reaction.Facepalm, Reaction.RacketSlam]),
    );
    expect(lossesOf(1)).toContain(Reaction.Console);
  });

  it('over a ball called out they may argue', () => {
    displayState.pointIsOwnError = true;
    displayState.umpireSignal = UmpireSignal.Out;
    expect(lossesOf(0)).toContain(Reaction.Argue);
    expect(lossesOf(1)).not.toContain(Reaction.Argue);
  });

  it('a partner distrusting them stands hands on hips instead', () => {
    displayState.pointIsOwnError = true;
    teamPlayers(Team.First)[0].trust = 0;
    expect(lossesOf(1)).toEqual(new Set([Reaction.HandsOnHips]));
  });

  it('nobody consoles after a point won off them', () => {
    expect(lossesOf(1)).not.toContain(Reaction.Console);
  });

  it('a long rally leaves them out of breath', () => {
    rallyState.hits = celebration.longRallyHits;
    expect(lossesOf(0)).toContain(Reaction.HandsOnKnees);
  });

  it('a lost game brings them down', () => {
    displayState.pointWinsGame = true;
    expect(lossesOf(0)).toEqual(
      new Set([Reaction.Kneel, Reaction.Sit, Reaction.LieDown, Reaction.Despair]),
    );
  });
});
