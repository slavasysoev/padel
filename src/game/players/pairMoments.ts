// What partners do together after a point: one gives the other a hand up from the floor, or they
// jump chest to chest or hug over a game won.
import { courtWidth } from '../../config/court.js';
import { pairMoment, wallMargin } from '../../config/players.js';
import { distanceBetween, directionTo, type Position } from '../../utils/geometry.js';
import { clamp } from '../../utils/math.js';
import { randomPick } from '../../utils/random.js';
import { pointOutcome, currentCelebration, teamPlayers } from '../state.js';
import { isBesideCourt, teams } from '../courtGeometry.js';
import type { Player, Team } from '../types.js';
import { isDown, lyingOf } from './fall.js';
import { Reaction } from './reactions.js';
import { distrustedOf } from './trust.js';

/** Decides, as the point ends, which pairs have a moment together. */
export function planPairMoments(winner: Team): void {
  const { pairMoments } = pointOutcome;
  pairMoments.clear();
  for (const team of teams) {
    const pair = teamPlayers(team).sort((first, second) => first.x - second.x);
    if (pair.length < 2 || distrustedOf(pair) || !canMeet(pair)) {
      continue;
    }
    const [low, high] = pair;
    if (isDown(low) !== isDown(high)) {
      const [fallen, helper] = isDown(low) ? [low, high] : [high, low];
      pairMoments.set(helper, { reaction: Reaction.HelpUp, partner: fallen, spot: null });
      const reaction = team === winner ? Reaction.Raise : Reaction.HandsOnKnees;
      pairMoments.set(fallen, { reaction, partner: helper, spot: null });
    } else if (
      !isDown(low) &&
      team === winner &&
      pointOutcome.winsGame &&
      Math.random() < pairMoment.joyChance
    ) {
      const reaction = randomPick([Reaction.ChestBump, Reaction.Hug]);
      const halfApart = pairMoment.joyDistance / 2;
      const margin = wallMargin + halfApart;
      const x = clamp((low.x + high.x) / 2, margin, courtWidth - margin);
      const y = (low.y + high.y) / 2;
      pairMoments.set(low, { reaction, partner: high, spot: { x: x - halfApart, y } });
      pairMoments.set(high, { reaction, partner: low, spot: { x: x + halfApart, y } });
    }
  }
}

function canMeet([first, second]: Player[]): boolean {
  const isFree = (player: Player): boolean =>
    !isBesideCourt(player.x) && player.bodyHitRemaining <= 0 && player.netTouchRemaining <= 0;
  const distance = distanceBetween(first, second);
  return isFree(first) && isFree(second) && distance <= pairMoment.maxDistance;
}

/** Where the player goes for the moment with the partner; null — they stay. */
export function momentSpotOf(player: Player): Position | null {
  const moment = pointOutcome.pairMoments.get(player);
  if (moment?.reaction === Reaction.HelpUp) {
    return helpSpotOf(moment.partner, player);
  }
  return moment?.spot ?? null;
}

/**
 * Beyond the head of the one on the floor, where there is room for it, or behind one at a wall;
 * once they are up, closer, from where the helper is.
 */
function helpSpotOf(fallen: Player, helper: Player): Position {
  if (!isDown(fallen)) {
    const toward = directionTo(fallen, helper);
    const distance = pairMoment.patDistance;
    return { x: fallen.x + toward.x * distance, y: fallen.y + toward.y * distance };
  }
  const { way, offWall } = lyingOf(fallen);
  const toward = offWall ?? way;
  const distance = pairMoment.helpReach;
  return { x: fallen.x + toward.x * distance, y: fallen.y + toward.y * distance };
}

/** The partner come to help the player up, or on the way. */
export function helperOf(player: Player): Player | null {
  const partner = currentCelebration() && pointOutcome.pairMoments.get(player)?.partner;
  const isHelping = partner && pointOutcome.pairMoments.get(partner)?.reaction === Reaction.HelpUp;
  return isHelping ? partner : null;
}

/** The player has got to where the moment happens. */
export function isAtMoment(player: Player): boolean {
  const spot = momentSpotOf(player);
  return spot !== null && distanceBetween(player, spot) <= pairMoment.arriveSlack;
}

/** On the floor, the player waits for the hand of the partner on the way. */
export function isAwaitingHelp(player: Player): boolean {
  const helper = helperOf(player);
  const elapsed = currentCelebration()?.elapsed ?? Infinity;
  return helper !== null && elapsed < pairMoment.helpWait && !isAtMoment(helper);
}
