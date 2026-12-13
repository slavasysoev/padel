// What a player is up to, as the figure shows it: their reaction to the point, whom they console
// or high-five, how far their swing has got; and the pieces the poses are built of.
import { type Celebration, matchState, rallyState, serveState } from '../../game/state.js';
import type { SwingPose, Stance, SwingAndStance } from '../../gfx/character/types.js';
import { type Player, Phase } from '../../game/types.js';
import { swingTime, ceremony, celebration, highFive } from '../../config/players.js';
import { distanceToNet } from '../../game/courtGeometry.js';
import { Reaction, reactionOf } from '../../game/players/reactions.js';
import { partnerOf } from '../../game/players/pair.js';
import { distanceBetween } from '../../utils/geometry.js';

/** The racket held still. */
export function held(swing: SwingPose, stance: Stance): SwingAndStance {
  return { swing, swingTo: swing, swingBlend: 0, stance };
}

export function blendStep(fraction: number): number {
  return Math.round(fraction * swingBlendSteps) / swingBlendSteps;
}

/**
 * The reaction the player is showing: all through the pause after a point, and at the end of the
 * match until everyone walks to the net.
 */
export function reactionShownOf(player: Player, afterPoint: Celebration | null): Reaction | null {
  const isOver =
    matchState.phase === Phase.GameOver && matchState.gameOverElapsed >= ceremony.netAt;
  return afterPoint && !isOver ? reactionOf(player, afterPoint.winner) : null;
}

/** The one a consoling player has come to, close enough to pat. */
export function consoledBy(player: Player, reaction: Reaction | null): Player | null {
  const hitter = rallyState.lastHitter;
  if (reaction !== Reaction.Console || !hitter) {
    return null;
  }
  const reach = celebration.consoleDistance + consoleSlack;
  return distanceBetween(player, hitter) <= reach ? hitter : null;
}

/** A winner come to the spot where the trophy is lifted. */
export function isAtTrophy(player: Player): boolean {
  return (
    isCeremony() &&
    player.team === matchState.winner &&
    distanceToNet(player.y) > ceremony.fromNet - ceremony.arriveSlack
  );
}

/** The partner the player is reaching out to for a high five on the way to the serve. */
export function highFivePartnerOf(player: Player): Player | null {
  const partner = partnerOf(player);
  const isMeeting = matchState.phase === Phase.Walk && serveState.highFive?.spots.has(player);
  if (!partner || !isMeeting) {
    return null;
  }
  return distanceBetween(player, partner) <= highFive.reachDistance ? partner : null;
}

export function swingProgressOf(player: Player): number {
  return 1 - player.swingRemaining / swingTime;
}

/** A consoling partner this much farther than the console distance still reaches, m. */
const consoleSlack = 0.15;

/** The racket blends between two poses in this many steps: each is a sprite of its own. */
const swingBlendSteps = 6;

/** The results of the match are over: the winners are being awarded. */
export function isCeremony(): boolean {
  return matchState.phase === Phase.GameOver && matchState.gameOverElapsed >= ceremony.trophyAt;
}
