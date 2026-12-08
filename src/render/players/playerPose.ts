import {
  type Preparation,
  type BodyPose,
  FreeArm,
  Mood,
  type SwingAndStance,
  SwingPose,
  Stance,
  headingSteps,
  quarterTurn,
} from '../../gfx/character/types.js';
import {
  type Player,
  Phase,
  type CourtWall,
  type ServeKind,
  SwingStyle,
  BotState,
  type Intercept,
} from '../../game/types.js';
import { type Celebration, matchState, rallyState, ball, teamPlayers } from '../../game/state.js';
import { isTrackingLob, type PlayerLook } from './playerMotion.js';
import { isTired } from '../../game/players/stamina.js';
import { pointPressure } from '../../game/players/trust.js';
import {
  backSign,
  fidget,
  racketWipeRate,
  rituals,
  breathingRate,
  swayRates,
  playerMotion,
  handshakeRate,
} from '../../config/render.js';
import { clamp, linearInterpolation, fullTurn } from '../../utils/math.js';
import { gestures, gestureBlendOf, Ritual, ritualOf } from './reactions.js';
import { bumpShout } from '../../game/players/bump.js';
import { isHoldingBall } from './serveBall.js';
import { stompWindUp, castPoses } from './castPoses.js';
import { castTime } from '../../config/abilities.js';
import {
  ballPickup,
  missTime,
  intro,
  lowBallZ,
  swingTime,
  swingContact,
  preparationTime,
  ceremony,
  celebration,
  highFive,
} from '../../config/players.js';
import { lyingPoseOf } from './playerFall.js';
import { isTweenerSwing, strokeKeysOf, swingKeysOf } from './strokes.js';
import type { Position } from '../../utils/geometry.js';
import { wrapHeading, headingAlong } from './heading.js';
import { serve } from '../../config/shots.js';
import {
  isServeStyle,
  isOverheadStyle,
  jumpOf,
  isContraparedBall,
  chargingSwingStyle,
} from '../../game/shots/shots.js';
import { isOnBackhandSide, distanceFrom, distanceToNet } from '../../game/geometry.js';
import { Reaction, reactionOf } from '../../game/players/reactions.js';
import { isDown } from '../../game/players/fall.js';
import { partnerOf } from '../../game/players/players.js';
import { callShout, leaveShout } from '../../game/rules/rally.js';

/** Players this close to the net after the match have come to tap rackets, m. */
const atNetDistance = 0.6;
/** A consoling partner this much farther than the console distance still reaches, m. */
const consoleSlack = 0.15;

/** Worked out once a frame per player, read by the pose, the heading and the hop. */
export type Gait = { strideFrame: number | null; preparation: GlassPreparation | null };
/** The racket being taken back, whether for a shot off the own glass, and whether at a low ball. */
type GlassPreparation = Preparation & { isContraparedBall: boolean; isLowBall: boolean };
/** The whole body, and the lean if the pose sets it rather than the steps. */
type FigurePose = BodyPose & { lean?: number };

/**
 * The whole body: down on the floor, reeling from a blow, diving, celebrating after a point, or playing — the face open while
 * shouting, the free hand up apologizing for knocking into the partner or calling the ball.
 */
export function bodyPoseOf(
  player: Player,
  afterPoint: Celebration | null,
  look: PlayerLook,
  gait: Gait,
): FigurePose {
  if (player.lieRemaining > 0) {
    const lying = lyingPoseOf(player, look.heading);
    return { ...lying, freeArm: FreeArm.Hang, mood: Mood.Sad, lean: wallLeanOf(lying.stance) };
  }
  const reeling = reelingPoseOf(player);
  if (reeling) {
    return reeling;
  }
  if (player.diveRemaining > 0) {
    const flying =
      player.swingRemaining > 0 ? strokePoseOf(player) : held(SwingPose.Dive, Stance.Stand);
    return { ...flying, freeArm: FreeArm.Hang, mood: Mood.Shout };
  }
  if (afterPoint) {
    return celebrationPoseOf(player, afterPoint, gait);
  }
  return (
    actingPoseOf(player, look) ?? {
      ...swingPoseOf(player, look, gait),
      freeArm: callingArmOf(player, look.heading),
      mood: playingMoodOf(player),
    }
  );
}

/** Folded up against a wall, the chest or the back is on it. */
function wallLeanOf(stance: Stance): number {
  if (stance === Stance.LegsBack) {
    return 1;
  }
  return stance === Stance.LegsAhead ? -1 : 0;
}

/** The face between and during the points: tiredness shows over the nerves. */
function playingMoodOf(player: Player): Mood {
  if (player.shoutRemaining > 0) {
    return Mood.Shout;
  }
  if (isTired(player)) {
    return Mood.Tired;
  }
  return matchState.phase === Phase.Serve && pointPressure() > 0 ? Mood.Tense : Mood.Neutral;
}

/** Whether the player waiting for the serve of a tense point is fidgeting now. */
function isFidgeting(player: Player): boolean {
  if (pointPressure() === 0) {
    return false;
  }
  const period = fidget.period * linearInterpolation(fidget.shakyShare, 1, player.trust);
  const phase = (matchState.time + matchState.players.indexOf(player) * rituals.stagger) % period;
  return phase < fidget.time;
}

/**
 * Standing as the server gets ready: signing to them behind the back, bent over catching breath when
 * tired, fidgeting when tense, or busy with a ritual now and then. Null — none of it.
 */
function waitingPoseOf(player: Player): SwingAndStance | null {
  const index = matchState.players.indexOf(player);
  const swingOf = (rate: number): number =>
    blendStep((1 + Math.sin(fullTurn * rate * matchState.time)) / 2);
  const { server, serveElapsed } = rallyState;
  if (server?.team === player.team && server !== player && serveElapsed < backSign.time) {
    return {
      swing: SwingPose.BackSign,
      swingTo: SwingPose.BackSignOpen,
      swingBlend: swingOf(backSign.rate),
      stance: Stance.Crouch,
    };
  }
  if (isTired(player)) {
    return {
      swing: SwingPose.Knees,
      swingTo: SwingPose.KneesDeep,
      swingBlend: swingOf(breathingRate),
      stance: Stance.Crouch,
    };
  }
  if (isFidgeting(player)) {
    const isTapping = index % 2 === 0;
    return {
      swing: isTapping ? SwingPose.ShoeTap : SwingPose.SpinOpen,
      swingTo: isTapping ? SwingPose.ShoeTapUp : SwingPose.SpinClosed,
      swingBlend: swingOf(fidget.rate),
      stance: Stance.Stand,
    };
  }
  const ritual = ritualOf(matchState.time, index);
  if (ritual === Ritual.Racket) {
    return {
      swing: SwingPose.RacketWipe,
      swingTo: SwingPose.RacketWipeUp,
      swingBlend: swingOf(racketWipeRate),
      stance: Stance.Stand,
    };
  }
  if (ritual === Ritual.Wipe) {
    return held(SwingPose.Wipe, Stance.Stand);
  }
  return ritual === Ritual.Cap ? held(SwingPose.CapTouch, Stance.Stand) : null;
}

/** Up, calling the ball or apologizing; out to the partner, leaving it to them. */
function callingArmOf(player: Player, heading: number): FreeArm {
  if (player.shoutRemaining <= 0) {
    return FreeArm.Hang;
  }
  if (player.shout === callShout || isApologizing(player)) {
    return FreeArm.Up;
  }
  const partner = player.shout === leaveShout ? partnerOf(player) : undefined;
  if (!partner) {
    return FreeArm.Hang;
  }
  const turn = wrapHeading(headingAlong(partner.x - player.x, partner.y - player.y) - heading);
  return turn > 0 && turn < headingSteps / 2 ? FreeArm.Across : FreeArm.Aside;
}

function isApologizing(player: Player): boolean {
  return player.shoutRemaining > 0 && player.shout === bumpShout;
}

/**
 * What takes the arms off the racket work between strokes: ducking under the partner's shot, using an ability, staggering from a
 * bump, bracing against a wall, or carried on by a swing that missed and then looking at the
 * racket. Null — none of it.
 */
function actingPoseOf(player: Player, look: PlayerLook): FigurePose | null {
  const isBusy = player.swingRemaining > 0 || isHoldingBall(player);
  if (isBusy) {
    return null;
  }
  const mood = player.shoutRemaining > 0 ? Mood.Shout : Mood.Neutral;
  const freeArm = FreeArm.Hang;
  if (player.duckRemaining > 0) {
    return { ...held(SwingPose.Duck, Stance.Squat), freeArm, mood: Mood.Shout, lean: 1 };
  }
  if (player.castAbility && player.castRemaining > 0) {
    const shown = player.stompRemaining > 0 ? stompWindUp : castPoses[player.castAbility];
    const swingBlend = blendStep(1 - player.castRemaining / castTime);
    return { ...shown, swingBlend, freeArm, mood };
  }
  if (player.bumpRemaining > 0 && !isApologizing(player)) {
    const stagger = held(SwingPose.Recoil, Stance.Lunge);
    return { ...stagger, freeArm, mood: Mood.Sad, lean: -1 };
  }
  if (player.wallTouchRemaining > 0) {
    return { ...wallPoseOf(player, look.heading), freeArm, mood };
  }
  if (player.missRemaining > 0) {
    if (player.missRemaining > missTime / 2) {
      const keys = swingKeysOf(player);
      const carried = held(keys[keys.length - 1].swing, Stance.Lunge);
      return { ...carried, freeArm, mood, lean: 1 };
    }
    return { ...held(SwingPose.Inspect, Stance.Stand), freeArm, mood: Mood.Sad };
  }
  return null;
}

/** Braced against a wall: by the quarter turns from the way the body faces to the wall. */
const wallPoses = [
  { swing: SwingPose.WallFront, stance: Stance.Lunge, lean: 1 },
  { swing: SwingPose.WallRight, stance: Stance.Stand, lean: 0 },
  { swing: SwingPose.WallBack, stance: Stance.Stand, lean: -1 },
  { swing: SwingPose.WallLeft, stance: Stance.Stand, lean: 0 },
];
/** The way to each wall across the floor. */
const wallWays: Record<CourtWall, Position> = {
  far: { x: 0, y: -1 },
  near: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function wallPoseOf(player: Player, heading: number): SwingAndStance & { lean: number } {
  const way = wallWays[player.wallTouched];
  const turn = wrapHeading(headingAlong(way.x, way.y) - heading);
  const { swing, stance, lean } = wallPoses[Math.round(turn / quarterTurn) % wallPoses.length];
  return { ...held(swing, stance), lean };
}

/**
 * Struck by the ball the player doubles up holding the body; off the net they recoil; stunned by a
 * stomp they sway with the arms hanging. Null — none of it.
 */
export function reelingPoseOf(player: Player): FigurePose | null {
  const pose = (swing: SwingPose, stance: Stance, mood: Mood, lean: number): FigurePose => ({
    ...held(swing, stance),
    freeArm: FreeArm.Hang,
    mood,
    lean,
  });
  if (player.bodyHitRemaining > 0) {
    return pose(SwingPose.Hurt, Stance.Crouch, Mood.Shout, 1);
  }
  if (player.netTouchRemaining > 0) {
    return pose(SwingPose.Recoil, Stance.Stand, Mood.Sad, -1);
  }
  if (player.stunRemaining > 0) {
    const sway = Math.sin(fullTurn * swayRates.daze * matchState.time);
    return pose(SwingPose.Dazed, Stance.Crouch, Mood.Sad, Math.sign(Math.round(sway)));
  }
  return null;
}

/** The racket held still. */
export function held(swing: SwingPose, stance: Stance): SwingAndStance {
  return { swing, swingTo: swing, swingBlend: 0, stance };
}

/**
 * Racket and legs. The serve by the padel rules: knees bent and the racket low behind while
 * charging and while the dropped ball falls; on its bounce a step in and an underhand swing. A
 * stroke runs through its racket poses. Before it, as the ball comes, the racket is taken back;
 * after it, the racket comes back up, ready. Standing still in play the knees are bent, and deeper
 * taking the racket back for a low ball.
 */
function swingPoseOf(player: Player, look: PlayerLook, gait: Gait): SwingAndStance {
  if (matchState.phase === Phase.Intro) {
    return introPoseOf(player, gait);
  }
  if (highFivePartnerOf(player)) {
    return held(SwingPose.HighFive, Stance.Stand);
  }
  if (isHoldingBall(player)) {
    if (matchState.phase === Phase.Walk) {
      return held(SwingPose.BallHand, Stance.Stand);
    }
    const release = rallyState.serveRelease;
    const poses = servePoses[rallyState.serveKind];
    if (release && release.elapsed >= serve.dropTime) {
      return held(poses.hit, Stance.Lunge);
    }
    if (release || player.isCharging) {
      return held(poses.back, Stance.Crouch);
    }
    return serveWaitPoseOf();
  }
  if (player.swingRemaining > 0) {
    return strokePoseOf(player);
  }
  const pickup = player === rallyState.server ? rallyState.ballPickup : null;
  if (pickup && pickup.elapsed !== null) {
    const raised = clamp((2 * pickup.elapsed) / ballPickup.time - 1, 0, 1);
    return {
      swing: SwingPose.Scoop,
      swingTo: SwingPose.ScoopUp,
      swingBlend: blendStep(raised),
      stance: raised < 1 / 2 ? Stance.DeepLunge : Stance.Crouch,
    };
  }
  const isPlaying = matchState.phase === Phase.Rally || matchState.phase === Phase.Serve;
  const isStepping = gait.strideFrame !== null;
  const waiting = !isStepping && matchState.phase === Phase.Serve ? waitingPoseOf(player) : null;
  if (waiting) {
    return waiting;
  }
  if (!isPlaying && !isStepping) {
    return held(SwingPose.Rest, Stance.Stand);
  }
  const stance = isStepping ? Stance.Stand : Stance.Crouch;
  if (gait.preparation) {
    const lowStance = isStepping ? Stance.Crouch : Stance.DeepCrouch;
    return {
      swing: SwingPose.Carry,
      ...gait.preparation,
      stance: gait.preparation.isLowBall ? lowStance : stance,
    };
  }
  if (isTrackingLob(player)) {
    return held(SwingPose.Track, Stance.Stand);
  }
  const recovery = (matchState.time - look.swingEndTime) / playerMotion.recoveryTime;
  if (recovery >= 0 && recovery < 1) {
    const keys = swingKeysOf(player);
    const swing = keys[keys.length - 1].swing;
    return { swing, swingTo: SwingPose.Carry, swingBlend: blendStep(recovery), stance };
  }
  return held(isTired(player) ? SwingPose.TiredCarry : SwingPose.Carry, stance);
}

/** The racket taken back with the ball still in hand, and meeting it, by the kind of serve. */
const servePoses: Record<ServeKind, { back: SwingPose; hit: SwingPose }> = {
  flat: { back: SwingPose.ServeBack, hit: SwingPose.LowHit },
  slice: { back: SwingPose.ServeSliceBack, hit: SwingPose.ServeSliceHit },
  kick: { back: SwingPose.ServeKickBack, hit: SwingPose.ServeKickHit },
};

/** In the intro before the match the player is at the net shaking hands. */
export function isShakingHands(): boolean {
  const { phase, introElapsed } = matchState;
  return phase === Phase.Intro && introElapsed >= intro.shakeAt && introElapsed < intro.warmUpAt;
}

/** The practice swing of the warm-up, from the take-back to the follow-through and back. */
const practiceSwing = [SwingPose.Carry, SwingPose.Back, SwingPose.Hit, SwingPose.Follow];

/** The hands go up and down, by team: the first one is the near one. */
const handshakePoses = [
  { swing: SwingPose.HandshakeNear, swingTo: SwingPose.HandshakeNearDown },
  { swing: SwingPose.HandshakeFar, swingTo: SwingPose.HandshakeFarDown },
];

/** Walking in, shaking hands, then swinging at no ball, each in their own time. */
function introPoseOf(player: Player, gait: Gait): SwingAndStance {
  const { introElapsed } = matchState;
  if (gait.strideFrame !== null || introElapsed < intro.shakeAt) {
    return held(SwingPose.Carry, Stance.Stand);
  }
  if (isShakingHands()) {
    const pump = (Math.sin(fullTurn * handshakeRate * introElapsed) + 1) / 2;
    return {
      ...handshakePoses[player.team],
      swingBlend: blendStep(pump),
      stance: Stance.Stand,
    };
  }
  const turn = introElapsed / intro.practiceSwingPeriod + matchState.players.indexOf(player) / 2;
  const progress = (turn % 1) * practiceSwing.length;
  const index = Math.floor(progress);
  return {
    swing: practiceSwing[index],
    swingTo: practiceSwing[(index + 1) % practiceSwing.length],
    swingBlend: blendStep(progress - index),
    stance: Stance.Crouch,
  };
}

/** The server waiting to serve: the free hand follows the ball bouncing off the floor. */
function serveWaitPoseOf(): SwingAndStance {
  const ballHeight = Math.min(1, ball.z / serve.tossAmplitude);
  return {
    swing: SwingPose.Bounce,
    swingTo: SwingPose.BallHand,
    swingBlend: blendStep(ballHeight),
    stance: Stance.Stand,
  };
}

/** The racket blends between two poses in this many steps: each is a sprite of its own. */
const swingBlendSteps = 6;
/** The smash is in the air between these shares of the swing. */
const smashAirborne = { from: 0.3, to: 0.7 };
/** A stroke at a far ball steps into the lunge from this share of the swing. */
const lungeFrom = 0.3;

export function blendStep(fraction: number): number {
  return Math.round(fraction * swingBlendSteps) / swingBlendSteps;
}

/** The racket between the stroke's poses around the swing's progress. */
function strokePoseOf(player: Player): SwingAndStance {
  const progress = swingProgressOf(player);
  const keys = swingKeysOf(player);
  const stance = strokeStanceOf(player, progress);
  const nextIndex = keys.findIndex((key) => key.at > progress);
  if (nextIndex === -1) {
    return held(keys[keys.length - 1].swing, stance);
  }
  const from = keys[Math.max(0, nextIndex - 1)];
  const to = keys[nextIndex];
  const fraction = to.at > from.at ? (progress - from.at) / (to.at - from.at) : 0;
  return { swing: from.swing, swingTo: to.swing, swingBlend: blendStep(fraction), stance };
}

/**
 * The serve steps in; a jump for a high ball pushes off and lands with knees bent, stretched out
 * in the air; a volley is played with knees bent; a stroke at a far ball lunges at it, and at a low one
 * the knees bend deep.
 */
function strokeStanceOf(player: Player, progress: number): Stance {
  const style = player.swingStyle;
  if (isServeStyle(style)) {
    return Stance.Lunge;
  }
  if (isTweenerSwing(player)) {
    return Stance.Straddle;
  }
  if (isOverheadStyle(style)) {
    const isInAir = progress >= smashAirborne.from && progress < smashAirborne.to;
    return jumpOf(player) > 0 && !isInAir ? Stance.Crouch : Stance.Stand;
  }
  const hasLunge = player.lungeX !== 0 || player.lungeY !== 0;
  const isLunging = hasLunge && progress >= lungeFrom;
  if (player.contactZ < lowBallZ) {
    return isLunging ? Stance.DeepLunge : Stance.DeepCrouch;
  }
  if (isLunging) {
    return Stance.Lunge;
  }
  return style === SwingStyle.Volley ? Stance.Crouch : Stance.Stand;
}

/**
 * Going for the ball — a bot chasing it, a human charging the hit — the player takes the racket
 * back as the ball comes, all the way by the time the swing starts. Null — not yet.
 */
export function preparationOf(player: Player): GlassPreparation | null {
  const target = player.chaseTarget;
  // In a replay the target is left from the rally's end.
  if (
    !target ||
    matchState.phase !== Phase.Rally ||
    !(player.isCharging || player.botState === BotState.Chase)
  ) {
    return null;
  }
  const untilSwing = target.time - swingTime * swingContact;
  const fraction = 1 - untilSwing / preparationTime;
  if (fraction <= 0) {
    return null;
  }
  const isBackhand = isOnBackhandSide(player, target.x);
  const isContraparedHit = isContraparedBall(player, target);
  const style = isContraparedHit ? SwingStyle.Contrapared : preparedStyleOf(player, target);
  return {
    swingTo: strokeKeysOf(style, isBackhand, target.z)[0].swing,
    swingBlend: blendStep(Math.min(1, fraction)),
    isContraparedBall: isContraparedHit,
    isLowBall: target.z < lowBallZ,
  };
}

/** The stroke the racket is being taken back for: a human's by the keys, a bot's as it picked. */
function preparedStyleOf(player: Player, target: Intercept): SwingStyle {
  if (player.controls) {
    return chargingSwingStyle(player, player.controls, target);
  }
  return player.plannedStyle ?? (target.bounces === 0 ? SwingStyle.Volley : SwingStyle.Ground);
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
  return distanceFrom(player, hitter.x, hitter.y) <= reach ? hitter : null;
}

/**
 * After a point everyone shows their reaction, stepping with the racket carried or hung. After the
 * match everyone walks to the net and taps rackets with the opponent across it, and the winners
 * lift the trophy.
 */
function celebrationPoseOf(player: Player, afterPoint: Celebration, gait: Gait): FigurePose {
  const isWinner = player.team === afterPoint.winner;
  const reaction = reactionShownOf(player, afterPoint);
  let mood: Mood = isWinner ? Mood.Happy : Mood.Sad;
  const isAngry = reaction === Reaction.RacketSlam || reaction === Reaction.Argue;
  if (player.shoutRemaining > 0 || isAngry) {
    mood = Mood.Shout;
  }
  const pose = (swing: SwingPose, freeArm: FreeArm = FreeArm.Hang): FigurePose => ({
    ...held(swing, Stance.Stand),
    freeArm,
    mood,
  });
  if (reaction) {
    const isConsoleOnTheWay = reaction === Reaction.Console && !consoledBy(player, reaction);
    if (gait.strideFrame !== null || isConsoleOnTheWay) {
      return pose(isWinner || reaction === Reaction.Console ? SwingPose.Carry : SwingPose.Droop);
    }
    // Once the partner is up, a pat on the shoulder.
    const helped = reaction === Reaction.HelpUp ? partnerOf(player) : undefined;
    const isHelpOver = helped !== undefined && !isDown(helped);
    const shown = gestures[isHelpOver ? Reaction.Console : reaction];
    const { swing, swingTo, stance, freeArm, lean } = shown;
    const swingBlend = blendStep(gestureBlendOf(shown, afterPoint.elapsed));
    return { swing, swingTo, swingBlend, stance, freeArm, mood, lean };
  }
  if (isAtTrophy(player)) {
    return isTrophyHolder(player) ? pose(SwingPose.Lift) : pose(SwingPose.Raise, FreeArm.Up);
  }
  if (distanceToNet(player.y) < atNetDistance) {
    return pose(SwingPose.Raise);
  }
  return pose(isWinner ? SwingPose.Carry : SwingPose.Droop);
}

/** The results of the match are over: the winners are being awarded. */
export function isCeremony(): boolean {
  return matchState.phase === Phase.GameOver && matchState.gameOverElapsed >= ceremony.trophyAt;
}

/** A winner come to the spot where the trophy is lifted. */
export function isAtTrophy(player: Player): boolean {
  return (
    isCeremony() &&
    player.team === matchState.winner &&
    distanceToNet(player.y) > ceremony.fromNet - ceremony.arriveSlack
  );
}

export function isTrophyHolder(player: Player): boolean {
  return teamPlayers(player.team)[0] === player;
}

/** The partner the player is reaching out to for a high five on the way to the serve. */
export function highFivePartnerOf(player: Player): Player | null {
  const partner = partnerOf(player);
  const isMeeting = matchState.phase === Phase.Walk && rallyState.highFive?.spots.has(player);
  if (!partner || !isMeeting) {
    return null;
  }
  return distanceFrom(player, partner.x, partner.y) <= highFive.reachDistance ? partner : null;
}

export function swingProgressOf(player: Player): number {
  return 1 - player.swingRemaining / swingTime;
}
