// How a player falls, lies and gets up: in a dive, knocked down by the partner, sinking down at a
// wall, or flat after a lost game.
import { dive, fall } from '../../config/players.js';
import { fallMotion, lieDownTime } from '../../config/render.js';
import { courtLength, courtWidth } from '../../config/court.js';
import {
  isDiving,
  isDown,
  isLying,
  lyingOf,
  hasRoom,
  type DivingPlayer,
  type Lying,
  type LyingPlayer,
} from '../../game/players/fall.js';
import { helperOf } from '../../game/players/pairMoments.js';
import { partnerOf } from '../../game/players/pair.js';
import { type Celebration, matchState } from '../../game/state.js';
import type { Player } from '../../game/types.js';
import {
  headingSteps,
  quarterTurn,
  Stance,
  type SwingAndStance,
  SwingPose,
  type Tumble,
} from '../../gfx/character/types.js';
import { nearestOnSegment, type Position } from '../../utils/geometry.js';
import { clamp, linearInterpolation } from '../../utils/math.js';
import { headingAlong, wrapHeading } from './heading.js';
import type { PlayerLook } from './playerMotion.js';
import { blendStep, held, reactionShownOf } from './playerActs.js';
import { gestures } from './gestures.js';

const halfTurn = headingSteps / 2;

/** Headings from one to the other the short way, negative counterclockwise. */
function turnBetween(from: number, to: number): number {
  return wrapHeading(to - from + halfTurn) - halfTurn;
}

/** Whether a body at `heading` falling toward `way` goes over onto its chest, not its back. */
function isOntoChest(way: number, heading: number): boolean {
  return Math.abs(turnBetween(heading, way)) <= quarterTurn;
}

/** How far the player has got in getting up, 0..1 (0 while lying still). */
function riseOf(player: LyingPlayer): number {
  return 1 - Math.min(1, player.pose.remaining / dive.riseTime);
}

/** How far the trunk has come up from the floor, 0..1. */
function liftedOf(rise: number): number {
  const { riseLift, riseKnees } = fallMotion;
  return clamp((rise - riseLift) / (riseKnees - riseLift), 0, 1);
}

/** How far over a body knocked down is, 0..1: the faster the further. */
function knockedShareOf(player: LyingPlayer): number {
  return Math.min(1, player.pose.elapsed / fallMotion.knockedTime) ** 2;
}

/**
 * Which way a body going down turns, so as to land on the chest or the back, not on the side: a
 * diver on the chest, one knocked down on whichever is nearer; so too against a wall. Null — the
 * player is up.
 */
export function headingDownOf(
  player: Player,
  heading: number,
  lieDownWay: Position | null,
): number | null {
  if (isDown(player)) {
    const { way, offWall } = lyingOf(player);
    const lying = offWall ? headingAlong(-offWall.x, -offWall.y) : headingAlong(way.x, way.y);
    const isKnockedDown = isLying(player) && player.pose.isKnockedDown;
    const isForward = !isKnockedDown || isOntoChest(lying, heading);
    return isForward ? lying : wrapHeading(lying + halfTurn);
  }
  return lieDownWay && headingAlong(-lieDownWay.x, -lieDownWay.y);
}

/** Racket and legs on the floor: lying, then up over the knees, or off the back sitting up. */
export function lyingPoseOf(player: LyingPlayer, heading: number): SwingAndStance {
  const { way, offWall } = lyingOf(player);
  const rise = riseOf(player);
  if (offWall) {
    const isFacingWall = isOntoChest(headingAlong(-offWall.x, -offWall.y), heading);
    return foldedPoseOf(player, rise, isFacingWall);
  }
  if (rise === 0 && player.pose.isKnockedDown) {
    const swingBlend = blendStep(knockedShareOf(player));
    return { swing: SwingPose.Recoil, swingTo: SwingPose.Prone, swingBlend, stance: Stance.Stand };
  }
  const isFaceDown = isOntoChest(headingAlong(way.x, way.y), heading);
  let stance: Stance = isFaceDown ? Stance.Kneel : Stance.Floor;
  if (rise >= fallMotion.riseCrouch) {
    stance = Stance.Crouch;
  } else if (rise >= fallMotion.riseKnees) {
    stance = isFaceDown ? Stance.DeepLunge : Stance.DeepCrouch;
  }
  const swingBlend = blendStep(liftedOf(rise));
  const swingTo = helperOf(player) ? SwingPose.HelpedUp : SwingPose.Carry;
  return { swing: SwingPose.Prone, swingTo, swingBlend, stance };
}

/** Folding at the hips: the chest stays up against the wall, or the back, the legs slide out flat. */
const foldingStances = {
  facing: [Stance.Crouch, Stance.Kneel, Stance.LegsBack],
  backing: [Stance.DeepCrouch, Stance.Floor, Stance.LegsAhead],
};

/** Down the wall to the floor, and back up. */
function foldedPoseOf(player: LyingPlayer, rise: number, isFacingWall: boolean): SwingAndStance {
  const sunk = Math.min(player.pose.elapsed / fallMotion.slumpTime, (1 - rise) * 2);
  const stances = isFacingWall ? foldingStances.facing : foldingStances.backing;
  const stance = stances[Math.min(stances.length - 1, Math.floor(sunk * stances.length))];
  return held(isFacingWall ? SwingPose.WallFront : SwingPose.Dazed, stance);
}

/** Limited to `tiltSteps` values, so that the sprites repeat. */
function steppedOf(share: number): number {
  return Math.round(clamp(share, 0, 1) * fallMotion.tiltSteps) / fallMotion.tiltSteps;
}

/** How the body is over from upright, if it is, in steps, so that the sprites repeat. */
export function tumbleOf(player: Player, heading: number): Tumble | undefined {
  if (isDiving(player)) {
    return flightTumbleOf(player, heading, lyingOf(player));
  }
  if (isLying(player)) {
    return floorTumbleOf(player, heading, lyingOf(player));
  }
  return undefined;
}

/**
 * Stretched out in the first part of the flight, turning the way there is room to lie. Flying into
 * a wall, only as far over as it leaves room for: the hands meet it.
 */
function flightTumbleOf(
  player: DivingPlayer,
  heading: number,
  { way, offWall }: Lying,
): Tumble | undefined {
  const { remaining, direction } = player.pose;
  const progress = 1 - remaining / dive.time;
  const flown = headingAlong(direction.x, direction.y);
  let share = progress / fallMotion.fallShare;
  let turn = 0;
  if (offWall) {
    share = Math.min(share, fallMotion.wallTilt, roomToTilt(player, offWall));
  } else {
    const turned = Math.min(1, progress / fallMotion.turnShare);
    turn = Math.round(turnBetween(flown, headingAlong(way.x, way.y)) * turned);
  }
  const step = steppedOf(share);
  if (step === 0) {
    return undefined;
  }
  return {
    share: step,
    way: wrapHeading(flown + turn - heading),
    brace: 0,
    kick: fallMotion.flightKick,
    isGrounded: false,
  };
}

/** How far over, as a share of a quarter turn, a body can be before it reaches the wall. */
function roomToTilt(player: DivingPlayer, offWall: Position): number {
  const wallX = offWall.x > 0 ? 0 : courtWidth;
  const wallY = offWall.y > 0 ? 0 : courtLength;
  const distance = offWall.x !== 0 ? Math.abs(player.x - wallX) : Math.abs(player.y - wallY);
  const { direction } = player.pose;
  const into = -(direction.x * offWall.x + direction.y * offWall.y);
  const reach = clamp((distance - fall.clearance) / (fall.ahead * into), 0, 1);
  return Math.asin(reach) / (Math.PI / 2);
}

/** On the floor: the feet kick up and come down; then a hand braces and the trunk comes up. */
function floorTumbleOf(
  player: LyingPlayer,
  heading: number,
  { way, offWall }: Lying,
): Tumble | undefined {
  const rise = riseOf(player);
  const fallen = player.pose.isKnockedDown ? knockedShareOf(player) : 1;
  const share = steppedOf(Math.min(fallen, 1 - liftedOf(rise)));
  if (offWall || share === 0) {
    return undefined;
  }
  // The hand goes down before the body comes up, and leaves the floor as it does; or takes the partner's.
  const braced = helperOf(player) ? 0 : Math.min(share, rise / fallMotion.riseLift);
  const brace = steppedOf(braced);
  const relativeWay = wrapHeading(headingAlong(way.x, way.y) - heading);
  return { share, way: relativeWay, brace, kick: kickOf(player), isGrounded: true };
}

/** The feet of a diver go on up as the chest lands, and come down. */
function kickOf(player: LyingPlayer): number {
  const progress = player.pose.elapsed / fallMotion.kickTime;
  if (player.pose.isKnockedDown || progress >= 1) {
    return 0;
  }
  const settling = linearInterpolation(fallMotion.flightKick, 0, progress);
  return steppedOf(settling + (1 - fallMotion.flightKick) * Math.sin(progress * Math.PI));
}

/** How high the body is off the floor, sprite units: flying, bouncing as it lands, or on the partner. */
export function fallLiftOf(player: Player, tumble: Tumble | undefined): number {
  if (isDiving(player)) {
    return Math.sin((1 - player.pose.remaining / dive.time) * Math.PI) * fallMotion.flightHeight;
  }
  if (!isLying(player) || !tumble) {
    return 0;
  }
  const { elapsed, isKnockedDown, isOnPartner } = player.pose;
  const bounced = isKnockedDown ? 1 : elapsed / fallMotion.bounceTime;
  const bounce = bounced < 1 ? Math.sin(bounced * Math.PI) * fallMotion.bounceHeight : 0;
  const onPartner = isOnPartner ? Math.min(1, elapsed / fallMotion.pileTime) : 0;
  return bounce + onPartner * fallMotion.pileHeight * tumble.share;
}

/** Sideways: toward the camera or away from it the body would be a blot. */
const lieDownWays: readonly Position[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
];

/** Which way the head goes falling flat after a lost game: clear of the walls and the partner. */
export function lieDownWayOf(player: Player, afterPoint: Celebration | null): Position | null {
  const reaction = reactionShownOf(player, afterPoint);
  if (!reaction || !gestures[reaction].isLying || isDown(player)) {
    return null;
  }
  const roomy = lieDownWays.filter((way) => hasRoom(player.team, player, way));
  const partner = partnerOf(player);
  const isClearOfPartner = (way: Position): boolean => {
    if (!partner) {
      return true;
    }
    const head = { x: player.x + way.x * fall.ahead, y: player.y };
    const nearest = nearestOnSegment({ from: player, to: head }, partner);
    return nearest.x === player.x;
  };
  return roomy.find(isClearOfPartner) ?? roomy.find(Boolean) ?? lieDownWays[0];
}

/** Falling flat on the back after a lost game, once up from a fall before it. */
export function lyingDownOf(
  look: PlayerLook,
  afterPoint: Celebration | null,
  way: Position | null,
): Tumble | undefined {
  if (!afterPoint || !way) {
    return undefined;
  }
  const elapsed = Math.min(afterPoint.elapsed, matchState.time - look.downTime);
  const share = steppedOf((elapsed / lieDownTime) ** 2);
  const relativeWay = wrapHeading(headingAlong(way.x, way.y) - look.heading);
  return share === 0 ? undefined : { share, way: relativeWay, brace: 0, kick: 0, isGrounded: true };
}
