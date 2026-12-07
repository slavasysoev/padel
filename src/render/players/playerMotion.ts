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
import { partnerOf } from '../../game/players/players.js';
import { gestures } from './reactions.js';
import { playerMotion, turnToGlassDistance, hops, camera } from '../../config/render.js';
import { stomp } from '../../config/abilities.js';
import { jumpOf } from '../../game/shots/shots.js';
import { isTired } from '../../game/players/stamina.js';

/**
 * What the drawing keeps of a player from frame to frame: the heading the body is shown at and
 * the game time it last turned, the heading it wants and since when, and when the last swing ends.
 */
export type PlayerLook = {
  heading: number;
  turnTime: number;
  wantedHeading: number;
  wantedTime: number;
  swingEndTime: number;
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
    return playHeadingOf(player, player.swingStyle === SwingStyle.Contrapared);
  }
  if (gait.preparation) {
    return playHeadingOf(player, gait.preparation.isContraparedBall);
  }
  const playHeading = playHeadingOf(player, isTurnedToGlass(player));
  if (!isStepping) {
    return playHeading;
  }
  const isFast = speedOf(player) >= sprint.minSpeed;
  const isForward = isForwardStep(stepHeadingOf(player, playHeading));
  if ((isFast && isForward) || player.sprintElapsed >= sprint.turnDelay) {
    return headingAlong(player.velocityX, player.velocityY);
  }
  return playHeading;
}

/** Standing after a point: to the partner pointed at or consoled, to the camera or to the net. */
function reactionHeadingOf(player: Player, reaction: Reaction | null): number {
  const toward =
    reaction === Reaction.PointAtPartner ? partnerOf(player) : consoledBy(player, reaction);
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
    };
    looks.set(player, look);
  }
  return look;
}

/**
 * The legs and the lean: steps forward, sideways or back relative to the body, walking or
 * running; running forward the body leans into the run, and back as it brakes.
 */
export function motionOf(player: Player, heading: number, strideFrame: number | null): Motion {
  if (strideFrame === null) {
    return { heading, strideFrame, stride: Stride.Run, stepHeading: 0, lean: 0 };
  }
  const stepHeading = stepHeadingOf(player, heading);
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

/** The player turns to the back glass to follow a ball that got behind them. */
function isTurnedToGlass(player: Player): boolean {
  return (
    matchState.phase === Phase.Rally &&
    courtHalfOf(ball.y) === player.team &&
    (ball.y - player.y) * forwardOf(player.team) < -turnToGlassDistance
  );
}

type Hop = { progress: number; shape: { height: number; squash: number; stretch: number } };

/**
 * The player's hop off the floor, if any: the jump for a high ball, an arc over the swing; the split step,
 * a hop as the opponent hits; a light bounce on the toes, standing ready for the opponent's
 * shot; or the winners' jumps of joy. Progress runs 0..1 from takeoff to landing.
 */
export function hopOf(player: Player, afterPoint: Celebration | null, gait: Gait): Hop | null {
  if (player.bodyHitRemaining > 0 || player.netTouchRemaining > 0 || player.stunRemaining > 0) {
    return null;
  }
  if (afterPoint) {
    const { cheer } = hops;
    const reaction = reactionShownOf(player, afterPoint);
    if (!reaction || !gestures[reaction].hasHops) {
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
  const behind = matchState.players.indexOf(player) * ready.stagger;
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
