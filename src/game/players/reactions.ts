// What each player does about the point just ended.
import { arguePeriod, celebration } from '../../config/players.js';
import { displayState, rallyState, teamPlayers } from '../state.js';
import { distrustOf } from './trust.js';
import { type Player, type Team, UmpireSignal } from '../types.js';

export const Reaction = {
  Raise: 'raise',
  Cheer: 'cheer',
  FistPump: 'fistPump',
  ChestThump: 'chestThump',
  PointAtPartner: 'pointAtPartner',
  Bow: 'bow',
  KneeSlide: 'kneeSlide',
  Despair: 'despair',
  Shrug: 'shrug',
  Facepalm: 'facepalm',
  RacketSlam: 'racketSlam',
  HandsOnHips: 'handsOnHips',
  HandsOnKnees: 'handsOnKnees',
  Kneel: 'kneel',
  Sit: 'sit',
  LieDown: 'lieDown',
  Console: 'console',
  Argue: 'argue',
  HelpUp: 'helpUp',
  ChestBump: 'chestBump',
  Hug: 'hug',
} as const;
export type Reaction = (typeof Reaction)[keyof typeof Reaction];

const gameWins = [Reaction.KneeSlide, Reaction.Raise, Reaction.Bow, Reaction.Cheer];
const gameLosses = [Reaction.Kneel, Reaction.Sit, Reaction.LieDown, Reaction.Despair];
const pointWins = [Reaction.Raise, Reaction.Cheer, Reaction.FistPump, Reaction.ChestThump];
const pairPointWins = [...pointWins, Reaction.PointAtPartner];
const ownErrors = [Reaction.Despair, Reaction.Facepalm, Reaction.RacketSlam];
const longRallyLosses = [Reaction.HandsOnKnees, Reaction.HandsOnHips];
const pointLosses = [Reaction.Shrug, Reaction.HandsOnHips, Reaction.Despair];

/**
 * A point that wins a game is felt harder. After their own error the one who hit last blames
 * themselves, and the partner mostly comes to console them, but stands hands on hips if they
 * distrust them; over a ball called out they may argue with the umpire. The partners react
 * differently, unless they have a moment together (see pairMoments.ts).
 */
export function reactionOf(player: Player, winner: Team): Reaction {
  const moment = displayState.pairMoments.get(player);
  if (moment) {
    return moment.reaction;
  }
  const variant = displayState.reactionVariant + player.indexInTeam;
  const pick = (reactions: readonly Reaction[]): Reaction => reactions[variant % reactions.length];
  if (player.team === winner) {
    if (displayState.pointWinsGame) {
      return pick(gameWins);
    }
    return pick(teamPlayers(winner).length > 1 ? pairPointWins : pointWins);
  }
  if (displayState.pointWinsGame) {
    return pick(gameLosses);
  }
  const hitter = rallyState.lastHitter;
  if (displayState.pointIsOwnError && hitter?.team === player.team) {
    if (player === hitter) {
      const isCalledOut = displayState.umpireSignal === UmpireSignal.Out;
      if (isCalledOut && displayState.reactionVariant % arguePeriod === 0) {
        return Reaction.Argue;
      }
      return pick(ownErrors);
    }
    if (distrustOf(hitter) > 0) {
      return Reaction.HandsOnHips;
    }
    if (displayState.reactionVariant % celebration.consoleSkipPeriod !== 0) {
      return Reaction.Console;
    }
  }
  return pick(rallyState.hits >= celebration.longRallyHits ? longRallyLosses : pointLosses);
}
