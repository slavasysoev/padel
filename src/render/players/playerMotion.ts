import { type Player, Team, Phase, SwingStyle } from '../../game/types.js';
import { headingAngle } from '../../gfx/character/vector.js';
import {
  stepWays,
  headingSteps,
  quarterTurn,
  type Motion,
  Stride,
} from '../../gfx/character/types.js';
import { isForwardStep } from '../../gfx/character/skeleton.js';
import { fullTurn } from '../../utils/math.js';
import { wrapHeading, headingAlong } from './heading.js';
import {
  type Celebration,
  displayState,
  matchState,
  ball,
  timeSinceLastHit,
  rallyState,
} from '../../game/state.js';
import {
  type Gait,
  isAtTrophy,
  reactionShownOf,
  isShakingHands,
  highFivePartnerOf,
  consoledBy,
  swingProgressOf,
} from './playerPose.js';
import { speedOf, courtHalfOf, forwardOf } from '../../game/geometry.js';
import { sprint } from '../../config/players.js';
import { Reaction } from '../../game/players/reactions.js';
import { isDown } from '../../game/players/fall.js';
import { partnerOf } from '../../game/players/players.js';
import { isAtMoment } from '../../game/players/pairMoments.js';
import { gestures } from './gestures.js';
import { Ritual, ritualOf } from './reactions.js';
import { isHoldingBall } from './serveBall.js';
import { isTweenerSwing } from './strokes.js';
import {
  playerMotion,
  turnToGlassDistance,
  hops,
  camera,
  skidLook,
  trackLook,
} from '../../config/render.js';
import { courtWidth, netY } from '../../config/court.js';
import { umpire } from '../../config/venue.js';
import { stomp } from '../../config/abilities.js';
import { jumpOf } from '../../game/shots/shots.js';
import { isTired } from '../../game/players/stamina.js';

/**
 * What the drawing keeps of a player from frame to frame: the heading the body is shown at and
 * the game time it last turned, the heading it wants and since when, when the last swing ends, and
 * when the player was last down from a fall, and since when they have been braking (null — not).
 */
export type PlayerLook = {
  heading: number;
  turnTime: number;
  wantedHeading: number;
  wantedTime: number;
  swingEndTime: number;
  downTime: number;
  brakeTime: number | null;
};
const looks = new WeakMap<Player, PlayerLook>();

/** Which way the player's steps go relative to a body at `heading`, one of `stepWays`. */
function stepHeadingOf(player: Player, heading: number): number {
  const turn = (Math.atan2(player.velocityX, -player.velocityY) - headingAngle(heading)) / fullTurn;
  return wrapHeading(Math.round(turn * stepWays) * (headingSteps / stepWays));
}

/** In play the player faces the net, or the back glass for a ball behind them. */
function playHeadingOf(player: Player, isTurned: boolean): number {
  return (player.team === Team.Second) !== isTurned ? headingSteps / 2 : 0;
}

/**
 * Which way the player wants to face. In play toward the net, or back to the glass to watch a
 * ball behind them; running fast the way they run: forward at once, any other way after a while.
 * Taking the racket back and swinging, toward the net, or the glass for a contrapared. After a
 * point the way they walk, else as the reaction asks, and to the camera with the trophy; for a
 * high five, to the partner.
 */
export function wantedHeadingOf(
  player: Player,
  afterPoint: Celebration | null,
  gait: Gait,
): number {
  const isStepping = gait.strideFrame !== null;
  if (afterPoint) {
    if (isStepping) {
      return headingAlong(player.velocityX, player.velocityY);
    }
    if (isAtTrophy(player)) {
      return headingSteps / 2;
    }
    return reactionHeadingOf(player, reactionShownOf(player, afterPoint));
  }
  if (matchState.phase === Phase.Intro) {
    if (isStepping) {
      return headingAlong(player.velocityX, player.velocityY);
    }
    // Shaking hands they stand in profile: the near one to the right of the far one.
    if (isShakingHands()) {
      return player.team === Team.First ? headingSteps - quarterTurn : quarterTurn;
    }
    return playHeadingOf(player, false);
  }
  const highFiveWith = highFivePartnerOf(player);
  if (highFiveWith && !isStepping) {
    return headingAlong(highFiveWith.x - player.x, highFiveWith.y - player.y);
  }
  if (player.swingRemaining > 0) {
    const isToGlass = player.swingStyle === SwingStyle.Contrapared || isTweenerSwing(player);
    return playHeadingOf(player, isToGlass);
  }
  if (gait.preparation) {
    return playHeadingOf(player, gait.preparation.isContraparedBall);
  }
  const playHeading = playHeadingOf(player, isTurnedToGlass(player));
  if (!isStepping) {
    return playHeading;
  }
  if (isTrackingLob(player)) {
    // Over the racket's shoulder.
    return wrapHeading(playHeading + trackLook.turn);
  }
  const isFast = speedOf(player) >= sprint.minSpeed;
  const isForward = isForwardStep(stepHeadingOf(player, playHeading));
  if ((isFast && isForward) || player.sprintElapsed >= sprint.turnDelay) {
    return headingAlong(player.velocityX, player.velocityY);
  }
  return playHeading;
}

/** Running back from the net under a high ball. */
export function isTrackingLob(player: Player): boolean {
  const speedBack = -player.velocityY * forwardOf(player.team);
  const isOpponentsLob = rallyState.lastHitTeam !== player.team && ball.z >= trackLook.ballZ;
  return matchState.phase === Phase.Rally && isOpponentsLob && speedBack >= trackLook.minSpeed;
}

/** Standing after a point: to the umpire argued with, to the partner pointed at or consoled, to the camera or to the net. */
function reactionHeadingOf(player: Player, reaction: Reaction | null): number {
  if (reaction === Reaction.Argue) {
    return headingAlong(courtWidth + umpire.wallOffset - player.x, netY - player.y);
  }
  let toward = displayState.pairMoments.get(player)?.partner ?? consoledBy(player, reaction);
  if (reaction === Reaction.PointAtPartner) {
    toward = partnerOf(player) ?? null;
  }
  if (toward) {
    return headingAlong(toward.x - player.x, toward.y - player.y);
  }
  const facesCamera = reaction !== null && gestures[reaction].facesCamera;
  return facesCamera ? headingSteps / 2 : playHeadingOf(player, false);
}

/**
 * The shown heading turns toward the wanted one one heading at a time, the short way,
 * once the player has wanted it long enough.
 */
export function turnedHeading(look: PlayerLook, wanted: number): number {
  if (wanted !== look.wantedHeading) {
    look.wantedHeading = wanted;
    look.wantedTime = matchState.time;
  }
  const difference = wrapHeading(wanted - look.heading + headingSteps / 2) - headingSteps / 2;
  const isSettled = matchState.time - look.wantedTime >= playerMotion.settleTime;
  const isStepDue = matchState.time - look.turnTime >= playerMotion.turnStepTime;
  if (difference !== 0 && isSettled && isStepDue) {
    look.heading = wrapHeading(look.heading + Math.sign(difference));
    look.turnTime = matchState.time;
  }
  return look.heading;
}

export function lookOf(player: Player, wantedHeading: number): PlayerLook {
  let look = looks.get(player);
  if (!look) {
    const time = matchState.time;
    look = {
      heading: wantedHeading,
      turnTime: time,
      wantedHeading,
      wantedTime: time,
      swingEndTime: -Infinity,
      downTime: -Infinity,
      brakeTime: null,
    };
    looks.set(player, look);
  }
  return look;
}

/** Slowing down hard for a moment already: the player skids. */
function isSkidding(player: Player, look: PlayerLook): boolean {
  if (!player.isBraking || speedOf(player) < skidLook.endSpeed) {
    look.brakeTime = null;
    return false;
  }
  if (look.brakeTime === null && speedOf(player) >= skidLook.minSpeed) {
    look.brakeTime = matchState.time;
  }
  return look.brakeTime !== null && matchState.time - look.brakeTime >= skidLook.delay;
}

/**
 * The legs and the lean: steps forward, sideways or back relative to the body, walking or
 * running; running forward the body leans into the run, and back as it brakes, skidding if hard.
 */
export function motionOf(player: Player, look: PlayerLook, strideFrame: number | null): Motion {
  const { heading } = look;
  const isSkid = isSkidding(player, look);
  if (strideFrame === null) {
    return { heading, strideFrame, stride: Stride.Run, stepHeading: 0, lean: 0 };
  }
  const stepHeading = stepHeadingOf(player, heading);
  if (isSkid) {
    const lean = isForwardStep(stepHeading) ? -1 : 0;
    return { heading, strideFrame: 0, stride: Stride.Skid, stepHeading, lean };
  }
  const isRunning = speedOf(player) >= playerMotion.walkMaxSpeed;
  let lean = 0;
  if (isRunning && isForwardStep(stepHeading)) {
    lean = player.isBraking ? -1 : 1;
  }
  return {
    heading,
    strideFrame,
    stride: isRunning ? Stride.Run : Stride.Walk,
    stepHeading,
    lean,
  };
}

/** The player turns to the back glass to follow a ball that got behind them, not to duck under it. */
function isTurnedToGlass(player: Player): boolean {
  return (
    matchState.phase === Phase.Rally &&
    player.duckRemaining <= 0 &&
    courtHalfOf(ball.y) === player.team &&
    (ball.y - player.y) * forwardOf(player.team) < -turnToGlassDistance
  );
}

export type Hop = { progress: number; shape: { height: number; squash: number; stretch: number } };

/**
 * The player's hop off the floor, if any: the jump for a high ball, an arc over the swing; the split step,
 * a hop as the opponent hits; a light bounce on the toes, standing ready for the opponent's
 * shot; or the winners' jumps of joy. Progress runs 0..1 from takeoff to landing.
 */
export function hopOf(player: Player, afterPoint: Celebration | null, gait: Gait): Hop | null {
  const isReeling =
    player.bodyHitRemaining > 0 || player.netTouchRemaining > 0 || player.stunRemaining > 0;
  if (isReeling || isDown(player)) {
    return null;
  }
  if (afterPoint) {
    const { cheer } = hops;
    const reaction = reactionShownOf(player, afterPoint);
    if (!reaction || !gestures[reaction].hasHops) {
      return null;
    }
    // Chest to chest they jump once both are there.
    const partner = displayState.pairMoments.get(player)?.partner;
    if (reaction === Reaction.ChestBump && partner && ![player, partner].every(isAtMoment)) {
      return null;
    }
    return { progress: (afterPoint.elapsed % cheer.duration) / cheer.duration, shape: cheer };
  }
  if (player.stompRemaining > 0) {
    return { progress: 1 - player.stompRemaining / stomp.windUp, shape: hops.stomp };
  }
  if (player.swingRemaining > 0) {
    const jump = jumpOf(player);
    if (jump <= 0) {
      return null;
    }
    const height = (jump * camera.focalLength) / camera.distance;
    return { progress: swingProgressOf(player), shape: { ...hops.smash, height } };
  }
  const playerIndex = matchState.players.indexOf(player);
  const isWaiting = matchState.phase === Phase.Serve && gait.strideFrame === null;
  if (isWaiting && !isTired(player) && !isHoldingBall(player)) {
    const isBouncing = ritualOf(matchState.time, playerIndex) === Ritual.Bounce;
    const { splitStep } = hops;
    const progress = (matchState.time % splitStep.duration) / splitStep.duration;
    return isBouncing ? { progress, shape: splitStep } : null;
  }
  if (matchState.phase !== Phase.Rally) {
    return null;
  }
  const sinceOpponentHit = timeSinceLastHit();
  const { splitStep, ready } = hops;
  if (player.team !== rallyState.lastHitTeam && sinceOpponentHit < splitStep.duration) {
    return { progress: sinceOpponentHit / splitStep.duration, shape: splitStep };
  }
  const isStill = gait.strideFrame === null && !player.isCharging && !isTired(player);
  if (!isStill || courtHalfOf(ball.y) === player.team) {
    return null;
  }
  const behind = playerIndex * ready.stagger;
  return { progress: (matchState.time / ready.duration + behind) % 1, shape: ready };
}

/** How high the hop lifts the player, sprite units. */
export function liftOf(hop: Hop | null): number {
  return hop ? Math.sin(hop.progress * Math.PI) * hop.shape.height : 0;
}

/**
 * Vertical scale of the body in a hop: squashed at the takeoff and the landing, stretched while
 * rising and falling fast, as is at the top.
 */
export function bodyStretchOf(hop: Hop | null): number {
  if (!hop) {
    return 1;
  }
  const { progress, shape } = hop;
  const { squashWindow } = hops;
  const fromGround = Math.min(progress, 1 - progress);
  if (fromGround < squashWindow) {
    return 1 - shape.squash * Math.sin((fromGround / squashWindow) * Math.PI);
  }
  return 1 + shape.stretch * Math.abs(Math.cos(progress * Math.PI));
}
