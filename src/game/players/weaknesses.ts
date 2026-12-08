// What the bots learn about each player in the match: which balls they fail to return. The bots
// then play those to them more (see shotChoice.ts and botServe).
import { botBehavior, weakness } from '../../config/bots.js';
import { PointKind } from '../rules/stats.js';
import { rallyState } from '../state.js';
import { ExtraChallenge, type Challenge, type Player } from '../types.js';
import { isHardFor } from './trust.js';

/** What the ball in play puts the one who meets it to, as it has flown so far. */
export function challengesNow(): Challenge[] {
  if (rallyState.isOffBackGlass) {
    return [...rallyState.challenges, ExtraChallenge.Glass];
  }
  return rallyState.challenges;
}

/** The last hit got through: its player coped with the ball it returned. */
export function recordReturn(): void {
  learnWeakness(rallyState.lastHitter, rallyState.answeredChallenges, 0);
}

/**
 * The point is over: the last hitter's error is a ball they couldn't cope with, a winner one that
 * the receiver couldn't. `culprit` — who lost it, if it was no shot that did: it tells nothing.
 */
export function recordLoss(kind: PointKind, culprit: Player | null): void {
  if (kind === PointKind.Error && !culprit) {
    learnWeakness(rallyState.lastHitter, rallyState.answeredChallenges, 1);
  } else if (kind === PointKind.Winner || kind === PointKind.Ace) {
    recordReturn();
    learnWeakness(rallyState.receiver, challengesNow(), 1);
  }
}

/** Moves the player's weakness to the challenges toward `outcome`: 1 — failed, 0 — coped. */
function learnWeakness(player: Player | null, challenges: Challenge[], outcome: number): void {
  // What an ability did says little about the shot.
  if (!player || isHardFor(player)) {
    return;
  }
  for (const challenge of challenges) {
    const known = weaknessTo(player, challenge);
    player.weaknesses[challenge] = known + (outcome - known) * weakness.learnRate;
  }
}

/** How often, 0 to 1, the player has lately failed to return such a ball. */
export function weaknessTo(player: Player, challenge: Challenge): number {
  return player.weaknesses[challenge] ?? 0;
}

/** The player's weakness to a shot landing `depth` m past the net: a deep one comes off the glass. */
export function weaknessToShot(player: Player, shot: Challenge | null, depth: number): number {
  return (
    (shot ? weaknessTo(player, shot) : 0) +
    (depth >= botBehavior.glassDepth ? weaknessTo(player, ExtraChallenge.Glass) : 0)
  );
}
