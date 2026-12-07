import { castTime, manaSpec, stomp } from '../config/abilities.js';
import { playerLookOf } from './teamLook.js';
import { castPoses, stompWindUp } from './castPoses.js';
import { strokeKeysOf } from './strokes.js';
import { bumpShout } from '../game/bump.js';
import { cameraPan } from '../config/camera.js';
import { backWallHeight, courtLength, courtWidth, netHeight, netY } from '../config/court.js';
import {
  bump,
  missTime,
  celebration,
  ceremony,
  dive,
  highFive,
  intro,
  preparationTime,
  sprint,
  swingContact,
  swingTime,
  lowBallZ,
} from '../config/players.js';
import {
  ballShadowHighZ,
  bigBallDepthScale,
  bodyTints,
  bounceMarkAlpha,
  breathingRate,
  fidget,
  rituals,
  colors,
  diveLook,
  effects,
  handshakeRate,
  hops,
  longArmScale,
  shiverFps,
  lieDownTime,
  playerMotion,
  playerScale,
  swayRates,
  type ShadowCaster,
  turnToGlassDistance,
  camera,
} from '../config/render.js';
import {
  characterHeight,
  characterSprite,
  freeHandSpot,
  type HandSpot,
  FreeArm,
  headingAngle,
  headYawToward,
  headingSteps,
  stepWays,
  isForwardStep,
  quarterTurn,
  Mood,
  spriteGrid,
  Stance,
  strideCycle,
  Stride,
  SwingPose,
  type BodyPose,
  type Motion,
  type Preparation,
  type SwingAndStance,
  type Tumble,
} from '../gfx/characterSprites.js';
import {
  contextOf,
  createCanvas,
  drawFrameLayer,
  drawingContext,
  renderFrameLayer,
  renderOffscreen,
} from '../gfx/canvas.js';
import { Align, drawText, glyphHeight, textWidth } from '../gfx/font.js';
import { onFrameResize } from '../gfx/frame.js';
import {
  drawBitmap,
  drawCross,
  drawLine,
  drawRectangle,
  drawSprite,
  fillEllipse,
  fillPolygon,
} from '../gfx/primitives.js';
import { depthScale, frontPanel, limitedDepthScale, projectToScreen } from '../gfx/projection.js';
import { isBallAway, isHoldingBall, type ServeBall } from './serveBall.js';
import { markerSprite } from '../gfx/sprites.js';
import { ballRows } from './ballLook.js';
import { gestureBlendOf, gestures, isWipingBrow } from './reactions.js';
import { Reaction, reactionOf } from '../game/reactions.js';
import { chargeHint, humanAim, serve } from '../config/shots.js';
import { abilityCharge, abilityCostOf, isAbilityReady } from '../game/abilities.js';
import { chargeFraction } from '../game/charge.js';
import { chargeHintRange } from '../game/chargeHint.js';
import {
  courtHalfOf,
  distanceFrom,
  distanceToNet,
  forwardOf,
  isOnBackhandSide,
  speedOf,
} from '../game/geometry.js';
import { partnerOf } from '../game/players.js';
import { servePlan } from '../game/serve.js';
import {
  canHit,
  isAimingShot,
  isContraparedBall,
  isServeStyle,
  jumpOf,
  chargingSwingStyle,
  isOverheadStyle,
  rallyAimX,
} from '../game/shots.js';
import {
  ball,
  type Celebration,
  celebrationOf,
  displayState,
  isTraining,
  matchState,
  rallyState,
  teamPlayers,
  timeSinceLastHit,
} from '../game/state.js';
import { isTired } from '../game/stamina.js';
import { pointPressure } from '../game/trust.js';
import {
  Ability,
  BotState,
  type CourtWall,
  GameMode,
  Phase,
  type ServeKind,
  SwingStyle,
  type Ball,
  type Intercept,
  type Player,
} from '../game/types.js';
import { directionTo, type Point } from '../utils/geometry.js';
import { blinkFrame, clamp, fullTurn, linearInterpolation, modulo } from '../utils/math.js';
import { light } from './lighting.js';
import { isNetMoving, netCrumpleAt, netDropAt } from './sway.js';
import type { Theme } from './themes/theme.js';

const markerBobFps = 4;
const scaleStep = 10;
/** Gaps above the head: the human marker, the player number, the charge bar, the shout bubble. */
const markerGap = 7;
const playerNumberGap = 10;
const shoutBubble = { gap: 3, padding: 2 };
/** Players this close to the net after the match have come to tap rackets, m. */
const atNetDistance = 0.6;
/** A consoling partner this much farther than the console distance still reaches, m. */
const consoleSlack = 0.15;
const chargeBarGap = 6;
const chargeBarWidth = 16;
const chargeBarFrameHeight = 4;
/**
 * The mana bar right above the head, as wide as the charge bar: the space it takes, the rest is
 * drawn that much higher; how fast the ability's icon blinks when ready.
 */
const abilityBarSpace = 6;
/** The frame around the mana bar and the strength bar under it. */
const abilityFrameHeight = 5;
const abilityBlinkFps = 4;
/** The ability's icon left of the mana bar, a pixel a character, from the top row down. */
const abilityIcons: Record<Ability, readonly string[]> = {
  [Ability.PowerShot]: ['...##', '..##.', '.####', '.##..', '##...'],
  [Ability.Stomp]: ['.##..', '.##..', '.##..', '.####', '#...#'],
  [Ability.CurveShot]: ['..##.', '.#..#', '.#...', '.#...', '..##.'],
  [Ability.HeavyShot]: ['.###.', '.#.#.', '#####', '#####', '#####'],
  [Ability.FireBall]: ['..#..', '.##..', '.###.', '#####', '.###.'],
  [Ability.Decoy]: ['##...', '##...', '.....', '...##', '...##'],
  [Ability.Freeze]: ['#.#.#', '.###.', '##.##', '.###.', '#.#.#'],
  [Ability.ManaDrain]: ['#...#', '##.##', '.###.', '..#..', '..#..'],
  [Ability.TimeSlow]: ['#####', '.###.', '..#..', '.#.#.', '#####'],
  [Ability.Dash]: ['#.#..', '.#.#.', '..#.#', '.#.#.', '#.#..'],
  [Ability.Shield]: ['#####', '#####', '#####', '.###.', '..#..'],
  [Ability.LongArms]: ['.....', '.#.#.', '#####', '.#.#.', '.....'],
  [Ability.Anthem]: ['..###', '..#.#', '..#.#', '###.#', '###..'],
  [Ability.Berserk]: ['#.#.#', '#####', '#####', '#####', '.###.'],
};
const abilityIconSize = 5;
const ballShadowRadius = 2;
/** Half the width of the cross under the ball, pixels. */
const ballMarkArm = 2;
const bounceMarkHalfWidth = 2;
/** Serve aim line dashes, pixels. */
const aimDash = { drawn: 3, skipped: 2 };

const netPostHeight = 1.0;
/** Net post in pixels: outlined, 2 wide inside. */
const netPostOutlineWidth = 4;
const netTapeThickness = 2;
const nearWallBaseZ = 0.05;
const nearWallFrameThickness = 2;

const ballPalette = { o: colors.outline, y: colors.ball, s: colors.ballShade, w: colors.ballGlint };

let netLayer: HTMLCanvasElement | null = null;
const foregroundLayers = new Map<Theme, HTMLCanvasElement>();
onFrameResize(() => {
  foregroundLayers.clear();
});

/** The net is drawn between the halves when sorting by depth; it gives where it was struck. */
export function drawNet(): void {
  const { marginX, marginY } = cameraPan;
  netLayer ??= renderOffscreen(
    () => {
      const quad = frontPanel(0, courtWidth, netY, 0, netHeight);
      const [topLeft, topRight] = quad;
      fillPolygon(quad, colors.netFill);
      fillPolygon(quad, colors.netMesh, (x, y) => (x + y) % 2 === 0);
      drawLine(topLeft, topRight, colors.netTape, netTapeThickness);
      drawLine(
        [topLeft[0], topLeft[1] + netTapeThickness],
        [topRight[0], topRight[1] + netTapeThickness],
        colors.netTapeShade,
      );
      for (const x of [0, courtWidth]) {
        const [bottomX, bottomY] = projectToScreen(x, netY, 0);
        const top = projectToScreen(x, netY, netPostHeight)[1];
        drawRectangle(bottomX - 2, top - 1, netPostOutlineWidth, bottomY - top + 2, colors.outline);
        drawRectangle(bottomX - 1, top, 2, bottomY - top, colors.netPost);
      }
    },
    marginX,
    marginY,
  );
  if (isNetMoving()) {
    drawGivingNet(netLayer);
  } else {
    drawingContext.drawImage(netLayer, -marginX, -marginY);
  }
}

/**
 * The baked net with each pixel column between the posts squashed down to its swinging top and
 * taken from the mesh drawn toward the dent; the bottom and the posts stay put.
 */
function drawGivingNet(layer: HTMLCanvasElement): void {
  const { marginX, marginY } = cameraPan;
  const [topLeft, , bottomRight, bottomLeft] = frontPanel(0, courtWidth, netY, 0, netHeight);
  // The posts stand at the ends of the net, half of each over it.
  const left = Math.round(bottomLeft[0]) + netPostOutlineWidth / 2;
  const right = Math.round(bottomRight[0]) - netPostOutlineWidth / 2;
  const top = Math.round(topLeft[1]);
  const height = Math.round(bottomLeft[1]) - top + 1;
  // Left of the net with its post, and right of it with the other.
  const leftWidth = left + marginX;
  drawingContext.drawImage(
    layer,
    0,
    0,
    leftWidth,
    layer.height,
    -marginX,
    -marginY,
    leftWidth,
    layer.height,
  );
  const rightWidth = layer.width - right - marginX;
  drawingContext.drawImage(
    layer,
    right + marginX,
    0,
    rightWidth,
    layer.height,
    right,
    -marginY,
    rightWidth,
    layer.height,
  );
  const metersPerPixel = courtWidth / (bottomRight[0] - bottomLeft[0]);
  for (let column = left; column < right; column++) {
    const x = (column + 1 / 2 - bottomLeft[0]) * metersPerPixel;
    const drop = Math.round(netDropAt(x));
    const source = clamp(column - Math.round(netCrumpleAt(x)), left, right - 1);
    drawingContext.drawImage(
      layer,
      source + marginX,
      top + marginY,
      1,
      height,
      column,
      top + drop,
      1,
      height - drop,
    );
  }
}

/** Near glass (frame only) and the theme's foreground, in front of everything. */
export function drawForeground(theme: Theme): void {
  const { marginX, marginY } = cameraPan;
  let foregroundLayer = foregroundLayers.get(theme);
  if (!foregroundLayer) {
    foregroundLayer = renderFrameLayer(
      () => {
        for (const x of [0, courtWidth]) {
          drawLine(
            projectToScreen(x, courtLength, 0),
            projectToScreen(x, courtLength, backWallHeight),
            colors.nearWallFrame,
            nearWallFrameThickness,
          );
        }
        drawLine(
          projectToScreen(0, courtLength, nearWallBaseZ),
          projectToScreen(courtWidth, courtLength, nearWallBaseZ),
          colors.nearWallBase,
          nearWallFrameThickness,
        );
        theme.drawForeground();
      },
      marginX,
      marginY,
    );
    foregroundLayers.set(theme, foregroundLayer);
  }
  drawFrameLayer(foregroundLayer, marginX, marginY);
}

/** Worked out once a frame per player, read by the pose, the heading and the hop. */
type Gait = { strideFrame: number | null; preparation: GlassPreparation | null };
/** The racket being taken back, whether for a shot off the own glass, and whether at a low ball. */
type GlassPreparation = Preparation & { isContraparedBall: boolean; isLowBall: boolean };
/** The whole body, and the lean if the pose sets it rather than the steps. */
type FigurePose = BodyPose & { lean?: number };

/**
 * What the drawing keeps of a player from frame to frame: the heading the body is shown at and
 * the game time it last turned, the heading it wants and since when, and when the last swing ends.
 */
type PlayerLook = {
  heading: number;
  turnTime: number;
  wantedHeading: number;
  wantedTime: number;
  swingEndTime: number;
};
const looks = new WeakMap<Player, PlayerLook>();

/**
 * The whole body: reeling from a blow, celebrating after a point, or playing — the face open while
 * shouting, the free hand up apologizing for knocking into the partner.
 */
function bodyPoseOf(
  player: Player,
  afterPoint: Celebration | null,
  look: PlayerLook,
  gait: Gait,
): FigurePose {
  const reeling = reelingPoseOf(player);
  if (reeling) {
    return reeling;
  }
  if (afterPoint) {
    return celebrationPoseOf(player, afterPoint, gait);
  }
  return (
    actingPoseOf(player, look) ?? {
      ...swingPoseOf(player, look, gait),
      freeArm: isApologizing(player) ? FreeArm.Up : FreeArm.Hang,
      mood: playingMoodOf(player),
    }
  );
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
 * Standing as the server gets ready: bent over catching breath when tired, fidgeting when tense,
 * or wiping the brow now and then. Null — none of it.
 */
function waitingPoseOf(player: Player): SwingAndStance | null {
  const index = matchState.players.indexOf(player);
  const swingOf = (rate: number): number =>
    blendStep((1 + Math.sin(fullTurn * rate * matchState.time)) / 2);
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
  return isWipingBrow(matchState.time, index) ? held(SwingPose.Wipe, Stance.Stand) : null;
}

function isApologizing(player: Player): boolean {
  return player.shoutRemaining > 0 && player.shout === bumpShout;
}

/**
 * What takes the arms off the racket work between strokes: using an ability, staggering from a
 * bump, bracing against a wall, or carried on by a swing that missed and then looking at the
 * racket. Null — none of it.
 */
function actingPoseOf(player: Player, look: PlayerLook): FigurePose | null {
  const isBusy =
    player.swingRemaining > 0 ||
    player.diveRemaining > 0 ||
    player.lieRemaining > 0 ||
    isHoldingBall(player);
  if (isBusy) {
    return null;
  }
  const mood = player.shoutRemaining > 0 ? Mood.Shout : Mood.Neutral;
  const freeArm = FreeArm.Hang;
  if (player.castRemaining > 0) {
    const shown = player.stompRemaining > 0 ? stompWindUp : castPoses[player.ability];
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
      const keys = strokeKeysOf(player.swingStyle, player.isBackhand, player.contactZ);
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
const wallWays: Record<CourtWall, { x: number; y: number }> = {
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
function reelingPoseOf(player: Player): FigurePose | null {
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
function held(swing: SwingPose, stance: Stance): SwingAndStance {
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
  if (player.diveRemaining > 0) {
    return held(SwingPose.Dive, Stance.Stand);
  }
  if (player.lieRemaining > 0) {
    // Getting up: the racket comes back as the body comes up, in a crouch until it is straight.
    const rise = riseOf(player);
    const lifted = liftedOf(rise);
    return {
      swing: SwingPose.Sprawl,
      swingTo: SwingPose.Carry,
      swingBlend: lifted,
      stance: lifted > 0 && rise < diveLook.riseStand ? Stance.Crouch : Stance.Stand,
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
  const recovery = (matchState.time - look.swingEndTime) / playerMotion.recoveryTime;
  if (recovery >= 0 && recovery < 1) {
    const keys = strokeKeysOf(player.swingStyle, player.isBackhand, player.contactZ);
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
function isShakingHands(): boolean {
  const { phase, introElapsed } = matchState;
  return phase === Phase.Intro && introElapsed >= intro.shakeAt && introElapsed < intro.warmUpAt;
}

/** The practice swing of the warm-up, from the take-back to the follow-through and back. */
const practiceSwing = [SwingPose.Carry, SwingPose.Back, SwingPose.Hit, SwingPose.Follow];

/** The hands go up and down, by team: 0 — the near one. */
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

function blendStep(fraction: number): number {
  return Math.round(fraction * swingBlendSteps) / swingBlendSteps;
}

/** The racket between the stroke's poses around the swing's progress. */
function strokePoseOf(player: Player): SwingAndStance {
  const progress = swingProgressOf(player);
  const keys = strokeKeysOf(player.swingStyle, player.isBackhand, player.contactZ);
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
function preparationOf(player: Player): GlassPreparation | null {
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
function reactionShownOf(player: Player, afterPoint: Celebration | null): Reaction | null {
  const isOver =
    matchState.phase === Phase.GameOver && matchState.gameOverElapsed >= ceremony.netAt;
  return afterPoint && !isOver ? reactionOf(player, afterPoint.winner) : null;
}

/** The one a consoling player has come to, close enough to pat. */
function consoledBy(player: Player, reaction: Reaction | null): Player | null {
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
  if (player.shoutRemaining > 0 || reaction === Reaction.RacketSlam) {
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
    const shown = gestures[reaction];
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
function isCeremony(): boolean {
  return matchState.phase === Phase.GameOver && matchState.gameOverElapsed >= ceremony.trophyAt;
}

/** A winner come to the spot where the trophy is lifted. */
function isAtTrophy(player: Player): boolean {
  return (
    isCeremony() &&
    player.team === matchState.winner &&
    distanceToNet(player.y) > ceremony.fromNet - ceremony.arriveSlack
  );
}

function isTrophyHolder(player: Player): boolean {
  return teamPlayers(player.team)[0] === player;
}

/** The partner the player is reaching out to for a high five on the way to the serve. */
function highFivePartnerOf(player: Player): Player | null {
  const partner = partnerOf(player);
  const isMeeting = matchState.phase === Phase.Walk && rallyState.highFive?.spots.has(player);
  if (!partner || !isMeeting) {
    return null;
  }
  return distanceFrom(player, partner.x, partner.y) <= highFive.reachDistance ? partner : null;
}

/** A heading kept within one turn. */
function wrapHeading(heading: number): number {
  return modulo(heading, headingSteps);
}

/** The heading of a way across the floor: court x runs to the screen's right, y toward the camera. */
function headingAlong(deltaX: number, deltaY: number): number {
  return wrapHeading(Math.round((Math.atan2(deltaX, -deltaY) / fullTurn) * headingSteps));
}

/** Which way the player's steps go relative to a body at `heading`, one of `stepWays`. */
function stepHeadingOf(player: Player, heading: number): number {
  const turn = (Math.atan2(player.velocityX, -player.velocityY) - headingAngle(heading)) / fullTurn;
  return wrapHeading(Math.round(turn * stepWays) * (headingSteps / stepWays));
}

/** In play the player faces the net, or the back glass for a ball behind them. */
function playHeadingOf(player: Player, isTurned: boolean): number {
  return (player.team === 1) !== isTurned ? headingSteps / 2 : 0;
}

/**
 * Which way the player wants to face. In play toward the net, or back to the glass to watch a
 * ball behind them; running fast the way they run: forward at once, any other way after a while.
 * Taking the racket back and swinging, toward the net, or the glass for a contrapared. After a
 * point the way they walk, else as the reaction asks, and to the camera with the trophy; for a
 * high five, to the partner.
 */
function wantedHeadingOf(player: Player, afterPoint: Celebration | null, gait: Gait): number {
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
      return player.team === 0 ? headingSteps - quarterTurn : quarterTurn;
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
function turnedHeading(look: PlayerLook, wanted: number): number {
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

function lookOf(player: Player, wantedHeading: number): PlayerLook {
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
function motionOf(player: Player, heading: number, strideFrame: number | null): Motion {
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

function swingProgressOf(player: Player): number {
  return 1 - player.swingRemaining / swingTime;
}

type Hop = { progress: number; shape: { height: number; squash: number; stretch: number } };

/**
 * The player's hop off the floor, if any: the jump for a high ball, an arc over the swing; the split step,
 * a hop as the opponent hits; a light bounce on the toes, standing ready for the opponent's
 * shot; or the winners' jumps of joy. Progress runs 0..1 from takeoff to landing.
 */
function hopOf(player: Player, afterPoint: Celebration | null, gait: Gait): Hop | null {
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
function liftOf(hop: Hop | null): number {
  return hop ? Math.sin(hop.progress * Math.PI) * hop.shape.height : 0;
}

/**
 * Vertical scale of the body in a hop: squashed at the takeoff and the landing, stretched while
 * rising and falling fast, as is at the top.
 */
function bodyStretchOf(hop: Hop | null): number {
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

/**
 * Where the player is drawn: a stroke below the head at a far ball leans the body toward it;
 * a bump jolts it away from the partner.
 */
function bodyPositionOf(player: Player): { x: number; y: number } {
  const jolt = bumpJoltOf(player);
  const style = player.swingStyle;
  if (player.swingRemaining <= 0 || isServeStyle(style) || isOverheadStyle(style)) {
    return jolt === noJolt ? player : { x: player.x + jolt.x, y: player.y + jolt.y };
  }
  const lean = Math.sin(swingProgressOf(player) * Math.PI);
  return {
    x: player.x + player.lungeX * lean + jolt.x,
    y: player.y + player.lungeY * lean + jolt.y,
  };
}

const noJolt = { x: 0, y: 0 } as const;

/** A bumped body jolts away from the partner and back, m. */
function bumpJoltOf(player: Player): Readonly<{ x: number; y: number }> {
  const partner = player.bumpRemaining > 0 ? partnerOf(player) : undefined;
  if (!partner) {
    return noJolt;
  }
  const away = directionTo(partner, player);
  const jolt = bump.jolt * Math.sin((player.bumpRemaining / bump.staggerTime) * Math.PI);
  return { x: away.x * jolt, y: away.y * jolt };
}

/** How the player is drawn this frame: the sprite, where the feet are, the hop and the stretch. */
export type Figure = {
  sprite: HTMLCanvasElement;
  footX: number;
  footY: number;
  scale: number;
  /** How high the body is off the floor, pixels. */
  lift: number;
  /** Vertical scale of the body; it keeps its volume, so it is 1 / stretchY wide. */
  stretchY: number;
  /** How high the body stands above the feet, pixels: the labels go above it. */
  height: number;
  /** Of the player holding the ball; null — of the others. */
  freeHand: HandSpot | null;
};

/**
 * Frame of the stride cycle while the player steps; null — the feet stay put, also when barely
 * moving, so that small adjustments don't flicker the legs.
 */
export function strideFrameOf(player: Player): number | null {
  if (speedOf(player) < playerMotion.minStepSpeed) {
    return null;
  }
  return Math.floor(player.stridesRun * strideCycle.frames) % strideCycle.frames;
}

/** Computed once a frame: both the shadows and the player are drawn from it. */
export function figureOf(player: Player): Figure {
  const position = bodyPositionOf(player);
  const [screenX, screenY] = projectToScreen(position.x, position.y, 0);
  const depth = limitedDepthScale(player.y, playerScale);
  const scale = Math.round(depth * scaleStep) / scaleStep;
  const afterPoint = celebrationOf();
  // A knee slide moves without stepping.
  const isSliding = reactionShownOf(player, afterPoint) === Reaction.KneeSlide;
  const gait: Gait = {
    strideFrame: isSliding ? null : strideFrameOf(player),
    preparation: preparationOf(player),
  };
  const wantedHeading = wantedHeadingOf(player, afterPoint, gait);
  const look = lookOf(player, wantedHeading);
  if (player.swingRemaining > 0) {
    look.swingEndTime = matchState.time + player.swingRemaining;
  }
  // A body on the floor doesn't turn.
  const isDown = player.diveRemaining > 0 || player.lieRemaining > 0;
  const heading = isDown ? look.heading : turnedHeading(look, wantedHeading);
  const tumble = lyingDownOf(player, afterPoint) ?? tumbleOf(player, heading);
  const pose = {
    scale,
    ...motionOf(player, heading, gait.strideFrame),
    ...bodyPoseOf(player, afterPoint, look, gait),
    tumble,
  };
  const { palette, appearance } = playerLookOf(player);
  const sprite = characterSprite(palette, appearance, {
    ...pose,
    headYaw: headYawOf(player, heading, tumble),
    armScale: player.longArmsRemaining > 0 ? longArmScale : 1,
  });
  const hop = hopOf(player, afterPoint, gait);
  const stretchY = bodyStretchOf(hop);
  const standingHeight = characterHeight * scale * stretchY;
  const lyingHeight = diveLook.lyingHeight * scale;
  return {
    sprite,
    footX: Math.round(screenX) + shiverOf(player),
    footY: Math.round(screenY),
    scale,
    lift: Math.round((liftOf(hop) + diveFlightOf(player)) * scale),
    stretchY,
    height: Math.round(linearInterpolation(standingHeight, lyingHeight, tumble?.share ?? 0)),
    freeHand: isHoldingBall(player) ? freeHandSpot(appearance, pose) : null,
  };
}

/** In play the eyes follow the ball, unless the body is down or reeling. */
function headYawOf(player: Player, heading: number, tumble: Tumble | undefined): number {
  const isInPlay = matchState.phase === Phase.Rally || matchState.phase === Phase.Serve;
  if (!isInPlay || tumble || isHoldingBall(player) || reelingPoseOf(player)) {
    return 0;
  }
  return headYawToward(heading, ball.x - player.x, ball.y - player.y);
}

/** A frozen body shivers a pixel from side to side. */
function shiverOf(player: Player): number {
  if (player.slowRemaining <= 0) {
    return 0;
  }
  return blinkFrame(matchState.time, shiverFps) === 0 ? -1 : 1;
}

/** Falling flat after a lost game. */
function lyingDownOf(player: Player, afterPoint: Celebration | null): Tumble | undefined {
  const reaction = reactionShownOf(player, afterPoint);
  if (!afterPoint || !reaction || !gestures[reaction].isLying) {
    return undefined;
  }
  const share = steppedOf(Math.min(1, afterPoint.elapsed / lieDownTime));
  // Over sideways: toward the camera or away from it the body would be a blot.
  return share === 0 ? undefined : { share, way: headingSteps - quarterTurn, brace: 0 };
}

/**
 * The body falls over in the first part of the dive toward the way it flew, lies, and gets up
 * over the last of the lying; in steps, so that the sprites repeat.
 */
function tumbleOf(player: Player, heading: number): Tumble | undefined {
  let share = 0;
  let brace = 0;
  if (player.diveRemaining > 0) {
    share = (1 - player.diveRemaining / dive.time) / diveLook.fallShare;
  } else if (player.lieRemaining > 0) {
    const rise = riseOf(player);
    share = 1 - liftedOf(rise);
    // The hand goes down before the body comes up, and leaves the floor as it does.
    brace = Math.min(share, rise / diveLook.riseLift);
  }
  const step = steppedOf(share);
  if (step === 0) {
    return undefined;
  }
  const flown = headingAlong(player.diveDirectionX, player.diveDirectionY);
  return { share: step, way: wrapHeading(flown - heading), brace: steppedOf(brace) };
}

/** How far the player has got in getting up, 0..1 (0 while lying still). */
function riseOf(player: Player): number {
  return 1 - Math.min(1, player.lieRemaining / dive.riseTime);
}

/** How far the body has come up from the floor, 0..1: it does so between `riseLift` and `riseStand`. */
function liftedOf(rise: number): number {
  return clamp((rise - diveLook.riseLift) / (diveLook.riseStand - diveLook.riseLift), 0, 1);
}

/** Limited to `tiltSteps` values, so that the sprites repeat. */
function steppedOf(share: number): number {
  return Math.round(Math.min(1, share) * diveLook.tiltSteps) / diveLook.tiltSteps;
}

/** How high the diving body flies, sprite units. */
function diveFlightOf(player: Player): number {
  if (player.diveRemaining <= 0) {
    return 0;
  }
  return Math.sin((1 - player.diveRemaining / dive.time) * Math.PI) * diveLook.flightHeight;
}

/** Draws the figure's sprite (or its silhouette) with the feet at (0, 0) of the current transform. */
export function drawFigureImage(figure: Figure, image: HTMLCanvasElement): void {
  const stretchX = 1 / figure.stretchY;
  drawingContext.drawImage(
    image,
    -Math.round(spriteGrid.originX * stretchX),
    -figure.lift - Math.round(spriteGrid.originY * figure.stretchY),
    Math.round(image.width * stretchX),
    Math.round(image.height * figure.stretchY),
  );
}

/** color → sprite → its silhouette. */
const silhouettes = new Map<string, WeakMap<HTMLCanvasElement, HTMLCanvasElement>>();

/** The sprite filled with one color (the shadow's by default), cached per sprite and color. */
export function silhouetteOf(
  sprite: HTMLCanvasElement,
  color: string = colors.shadowSolid,
): HTMLCanvasElement {
  let byColor = silhouettes.get(color);
  if (!byColor) {
    byColor = new WeakMap();
    silhouettes.set(color, byColor);
  }
  let silhouette = byColor.get(sprite);
  if (!silhouette) {
    silhouette = createCanvas(sprite.width, sprite.height);
    const context = contextOf(silhouette);
    context.drawImage(sprite, 0, 0);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = color;
    context.fillRect(0, 0, sprite.width, sprite.height);
    byColor.set(sprite, silhouette);
  }
  return silhouette;
}

/**
 * The body's shadow on the floor: the silhouette laid down from the feet, each pixel of height
 * moving it right and down by the sun's offsets. A hop lifts the shadow away from the feet too.
 */
function drawPlayerShadow(figure: Figure, caster: ShadowCaster): void {
  drawingContext.save();
  drawingContext.translate(figure.footX, figure.footY);
  // Up the sprite (negative y) turns into right and down along the floor.
  drawingContext.transform(1, 0, -caster.right, -caster.down, 0, 0);
  drawingContext.globalAlpha = caster.alpha;
  drawFigureImage(figure, silhouetteOf(figure.sprite));
  drawingContext.restore();
}

/** Where on the floor the shadow of a point `height` pixels above `floorPoint` falls. */
function shadowOnFloor(floorPoint: Point, height: number, caster: ShadowCaster): Point {
  return [floorPoint[0] + height * caster.right, floorPoint[1] + height * caster.down];
}

/** Side of the checker tile that dots the net's shadow like its mesh. */
const meshTileSize = 2;
let netShadowPattern: CanvasPattern | null = null;

/** Every other pixel in the shadow color: one fill instead of a pixel at a time. */
function netShadowFill(): CanvasPattern {
  if (!netShadowPattern) {
    const tile = createCanvas(meshTileSize, meshTileSize);
    const context = contextOf(tile);
    context.fillStyle = colors.shadowSolid;
    context.fillRect(0, 0, 1, 1);
    context.fillRect(1, 1, 1, 1);
    netShadowPattern = drawingContext.createPattern(tile, 'repeat');
    if (!netShadowPattern) {
      throw new Error('canvas pattern is not available');
    }
  }
  return netShadowPattern;
}

/** The net's shadow: its mesh dotted on the floor, the tape a solid line. */
function drawNetShadow(caster: ShadowCaster): void {
  const [topLeft, topRight, bottomRight, bottomLeft] = frontPanel(
    0,
    courtWidth,
    netY,
    0,
    netHeight,
  );
  const tapeLeft = shadowOnFloor(bottomLeft, bottomLeft[1] - topLeft[1], caster);
  const tapeRight = shadowOnFloor(bottomRight, bottomRight[1] - topRight[1], caster);
  drawingContext.globalAlpha = caster.alpha;
  fillPolygon([bottomLeft, bottomRight, tapeRight, tapeLeft], netShadowFill());
  drawLine(tapeLeft, tapeRight, colors.shadowSolid);
  drawingContext.globalAlpha = 1;
}

/** The ball's shadow falls as far from the spot under it as the ball is high. */
function drawBallShadow(
  caster: ShadowCaster,
  drawn: Ball,
  heldBall: ServeBall | null = null,
): void {
  let under = projectToScreen(drawn.x, drawn.y, 0);
  let ballY = projectToScreen(drawn.x, drawn.y, drawn.z)[1];
  if (heldBall) {
    under = [heldBall.x, heldBall.floorY];
    ballY = heldBall.y;
  }
  const height = under[1] - ballY;
  const [x, y] = shadowOnFloor(under, height, caster);
  drawingContext.globalAlpha = caster.alpha;
  fillEllipse(x, y, drawn.z > ballShadowHighZ ? 1 : ballShadowRadius, 1, colors.shadowSolid);
  drawingContext.globalAlpha = 1;
}

/** The spot on the floor right under the ball, green when a human player can hit it. */
function drawBallMark(): void {
  if (matchState.phase !== Phase.Rally || ball.isOut) {
    return;
  }
  const isInReach = matchState.players.some((player) => player.controls && canHit(player));
  const [x, y] = projectToScreen(ball.x, ball.y, 0);
  const color = isInReach ? colors.ballMarkInReach : colors.ballMark;
  drawRectangle(x - ballMarkArm, y, ballMarkArm * 2 + 1, 1, color);
  drawRectangle(x, y - 1, 1, ballMarkArm + 1, color);
}

export function drawPlayer(player: Player, figure: Figure): void {
  const { footX, footY } = figure;
  drawingContext.save();
  drawingContext.translate(footX, footY);
  drawFigureImage(figure, figure.sprite);
  const tint = bodyTintOf(player);
  if (tint) {
    drawingContext.globalAlpha = tint.alpha;
    drawFigureImage(figure, silhouetteOf(figure.sprite, tint.color));
  }
  drawingContext.restore();

  const top = footY - figure.lift - figure.height;
  // Neither the intro nor the ceremony is the time for bars and markers.
  if (isCeremony() || matchState.phase === Phase.Intro) {
    if (isAtTrophy(player) && isTrophyHolder(player)) {
      drawTrophy(footX, footY - figure.lift - Math.round(trophyHeight * figure.scale));
    }
    return;
  }
  // The training has neither abilities nor fatigue.
  if (!isTraining()) {
    drawAbilityBar(player, footX, top);
  }
  if (player.stunRemaining > 0) {
    drawStunStars(footX, top);
  }
  const aboveBar = top - abilityBarSpace;
  if (player.humanNumber > 0) {
    drawHumanMarker(player, footX, aboveBar);
  }
  if (player.isCharging) {
    drawChargeBar(player, footX, aboveBar);
  }
  if (player.shoutRemaining > 0) {
    const markerHeight = player.humanNumber > 0 ? markerGap + playerNumberGap : 0;
    drawShoutBubble(player.shout, footX, aboveBar - markerHeight);
  }
}

/** A frozen body is icy blue; one in a rage pulses red. */
function bodyTintOf(player: Player): { color: string; alpha: number } | null {
  if (player.slowRemaining > 0) {
    return bodyTints.frozen;
  }
  if (player.berserkRemaining > 0) {
    const { color, alpha, pulsesPerSecond } = bodyTints.rage;
    const pulse = (1 + Math.sin(fullTurn * pulsesPerSecond * matchState.time)) / 2;
    return { color, alpha: alpha * pulse };
  }
  return null;
}

/** The mana bar with a tick at what the ability costs, the stamina under it, the ability's icon left. */
function drawAbilityBar(player: Player, footX: number, top: number): void {
  const x = Math.round(footX - chargeBarWidth / 2);
  const y = top - abilityBarSpace + 1;
  drawRectangle(x - 1, y - 1, chargeBarWidth + 2, abilityFrameHeight, colors.outline);
  const manaWidth = Math.round((chargeBarWidth * player.mana) / manaSpec.max);
  drawRectangle(x, y, manaWidth, 2, colors.manaBar);
  const staminaColor = isTired(player) ? colors.warning : colors.staminaBar;
  drawRectangle(x, y + 2, Math.round(chargeBarWidth * player.stamina), 1, staminaColor);
  const costX = x + Math.round((chargeBarWidth * abilityCostOf(player)) / manaSpec.max);
  drawRectangle(costX, y, 1, 2, colors.manaCost);
  // Outlined, bottom-aligned with the bar's frame, a pixel apart.
  const iconBottom = y - 1 + abilityFrameHeight;
  drawAbilityIcon(player, x - 2 - 1 - abilityIconSize, iconBottom - 1 - abilityIconSize);
}

/** On cooldown it fills up from the bottom; ready, it blinks; a shot armed blazes. */
function drawAbilityIcon(player: Player, x: number, y: number): void {
  drawRectangle(x - 1, y - 1, abilityIconSize + 2, abilityIconSize + 2, colors.outline);
  const blink = blinkFrame(matchState.time, abilityBlinkFps);
  let color = colors.manaBar;
  if (player.armedShot) {
    color = colors.abilityArmed[blink];
  } else if (isAbilityReady(player)) {
    color = colors.abilityReady[blink];
  }
  const chargedRows = Math.round(abilityIconSize * abilityCharge(player));
  abilityIcons[player.ability].forEach((row, rowIndex) => {
    const rowColor = rowIndex < abilityIconSize - chargedRows ? colors.abilityIconDim : color;
    for (let column = 0; column < row.length; column++) {
      if (row[column] === '#') {
        drawRectangle(x + column, y + rowIndex, 1, 1, rowColor);
      }
    }
  });
}

const trophyRows = [
  '###########',
  '#.#######.#',
  '#.#######.#',
  '.##.###.##.',
  '....###....',
  '.....#.....',
  '....###....',
  '..#######..',
];
/** The trophy's foot is this high above the feet of who lifts it, sprite units. */
const trophyHeight = 37;
/** The glint on the cup, from its top left corner. */
const trophyGlint = { x: 3, y: 1, width: 1, height: 2 };

/** The cup, outlined, standing on (x, bottom). */
function drawTrophy(x: number, bottom: number): void {
  const left = x - Math.floor(trophyRows[0].length / 2);
  const top = bottom - trophyRows.length;
  for (const [offsetX, offsetY] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ]) {
    drawBitmap(trophyRows, colors.outline, left + offsetX, top + offsetY);
  }
  drawBitmap(trophyRows, colors.trophy, left, top);
  const { x: glintX, y: glintY, width, height } = trophyGlint;
  drawRectangle(left + glintX, top + glintY, width, height, colors.trophyGlint);
}

/** Stars circling over the head. */
function drawStunStars(footX: number, top: number): void {
  const { count, turnsPerSecond, radiusX, radiusY } = effects.stunStars;
  for (let star = 0; star < count; star++) {
    const angle = fullTurn * (matchState.time * turnsPerSecond + star / count);
    const x = Math.round(footX + Math.cos(angle) * radiusX);
    const y = Math.round(top + Math.sin(angle) * radiusY);
    drawCross(x, y, colors.stunStar);
    drawRectangle(x, y, 1, 1, colors.stunStarGlint);
  }
}

/** A speech bubble, outlined, with a 1 pixel wide tail down to (tailX, bottom). */
export function drawShoutBubble(text: string, tailX: number, bottom: number): void {
  const { gap, padding } = shoutBubble;
  const width = textWidth(text) + 2 * padding;
  const height = glyphHeight + 2 * padding;
  const x = Math.round(tailX - width / 2);
  const y = bottom - gap - height;
  drawRectangle(x - 1, y - 1, width + 2, height + 2, colors.outline);
  drawRectangle(x, y, width, height, colors.white);
  drawRectangle(tailX - 1, y + height, 1 + 2, gap - 1, colors.outline);
  drawRectangle(tailX, y + height, 1, gap - 2, colors.white);
  drawText(text, tailX, y + padding, colors.outline, 1, Align.Center, false);
}

function drawChargeBar(player: Player, footX: number, top: number): void {
  const fraction = chargeFraction(player);
  const x = Math.round(footX - chargeBarWidth / 2);
  const y = top - markerGap - chargeBarGap;
  drawRectangle(x - 1, y - 1, chargeBarWidth + 2, chargeBarFrameHeight, colors.outline);
  // Under the bar: the power that lands the ball in the court.
  const hint = chargeHintOf(player);
  if (hint) {
    const hintStart = Math.round(chargeBarWidth * hint.min);
    const hintEnd = Math.round(chargeBarWidth * hint.max);
    drawRectangle(x + hintStart, y + 2, Math.max(1, hintEnd - hintStart), 1, colors.chargeHint);
  }
  drawRectangle(
    x,
    y,
    Math.round(chargeBarWidth * fraction),
    2,
    fraction >= 1 ? colors.warning : colors.accent,
  );
}

type PowerRange = ReturnType<typeof chargeHintRange>;
/** The last charge hint of each human and the game time it was computed at. */
const chargeHints = new WeakMap<Player, { time: number; range: PowerRange }>();

function chargeHintOf(player: Player): PowerRange {
  const cached = chargeHints.get(player);
  if (cached && matchState.time - cached.time < chargeHint.refreshInterval) {
    return cached.range;
  }
  const range = chargeHintRange(player);
  chargeHints.set(player, { time: matchState.time, range });
  return range;
}

function drawHumanMarker(player: Player, footX: number, top: number): void {
  const color = colors.humanMarker[player.humanNumber - 1];
  const bob = blinkFrame(matchState.time, markerBobFps);
  drawBitmap(markerSprite, color, footX - 2, top - markerGap + bob);
  if (matchState.mode === GameMode.DoublesTwoHumans) {
    drawText(
      String(player.humanNumber),
      footX,
      top - markerGap - playerNumberGap + bob,
      color,
      1,
      Align.Center,
    );
  }
}

/** The ball, or the decoy flying with it. */
export function drawBall(drawn: Ball = ball, heldBall: ServeBall | null = null): void {
  const [x, y] = heldBall ? [heldBall.x, heldBall.y] : projectToScreen(drawn.x, drawn.y, drawn.z);
  const isNear = depthScale(drawn.y) > bigBallDepthScale;
  const rows = ballRows(drawn, isNear, matchState.time, drawn === ball);
  drawSprite(
    rows,
    ballPalette,
    Math.round(x) - Math.floor(rows[0].length / 2),
    Math.round(y) - rows.length,
  );
}

/** Dashed line on the floor from a human server's ball in the aimed direction. */
function drawServeAim(): void {
  if (matchState.phase !== Phase.Serve || !rallyState.server?.controls) {
    return;
  }
  const plan = servePlan();
  const deltaX = plan.aimX - plan.from.x;
  const deltaY = plan.aimY - plan.from.y;
  const scale = serve.aimLineLength / Math.hypot(deltaX, deltaY);
  drawLine(
    projectToScreen(plan.from.x, plan.from.y, 0),
    projectToScreen(plan.from.x + deltaX * scale, plan.from.y + deltaY * scale, 0),
    colors.aim,
    1,
    aimDash,
  );
}

/** A cross on the opponents' floor where each human aiming a rally shot is aiming. */
function drawRallyAims(): void {
  if (matchState.phase !== Phase.Rally) {
    return;
  }
  for (const player of matchState.players) {
    if (player.controls && isAimingShot(player)) {
      const [x, y] = projectToScreen(
        rallyAimX(player.aimSide, player.aimHeldTime),
        netY + forwardOf(player.team) * humanAim.depth,
        0,
      );
      drawCross(Math.round(x), Math.round(y), colors.aim);
    }
  }
}

/** Shadows, bounce marks and the aims — everything lying on the floor. */
export function drawGroundLayer(figures: readonly Figure[], heldBall: ServeBall | null): void {
  for (const mark of displayState.marks) {
    const [x, y] = projectToScreen(mark.x, mark.y, 0);
    drawRectangle(
      x - bounceMarkHalfWidth,
      y,
      bounceMarkHalfWidth * 2,
      1,
      `rgba(255,255,255,${(mark.life * bounceMarkAlpha).toFixed(2)})`,
    );
  }

  for (const caster of light.shadows) {
    drawNetShadow(caster);
    for (const figure of figures) {
      drawPlayerShadow(figure, caster);
    }
    if (!isBallAway()) {
      drawBallShadow(caster, ball, heldBall);
    }
    if (rallyState.decoy) {
      drawBallShadow(caster, rallyState.decoy);
    }
  }
  drawBallMark();

  drawServeAim();
  drawRallyAims();
}
