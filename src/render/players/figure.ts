import { type Player, Phase } from '../../game/types.js';
import { type Position, directionTo } from '../../utils/geometry.js';
import { isServeStyle, isOverheadStyle } from '../../game/shots/shots.js';
import {
  swingProgressOf,
  reactionShownOf,
  type Gait,
  preparationOf,
  bodyPoseOf,
  reelingPoseOf,
  riseOf,
  liftedOf,
} from './playerPose.js';
import { partnerOf } from '../../game/players/players.js';
import { bump, dive } from '../../config/players.js';
import { type HandSpot, characterSprite, freeHandSpot } from '../../gfx/character/sprite.js';
import {
  strideCycle,
  characterHeight,
  type Tumble,
  headingSteps,
  quarterTurn,
  spriteGrid,
} from '../../gfx/character/types.js';
import { headYawToward } from '../../gfx/character/skeleton.js';
import { speedOf } from '../../game/geometry.js';
import {
  playerMotion,
  playerScale,
  longArmScale,
  diveLook,
  shiverFps,
  lieDownTime,
  colors,
} from '../../config/render.js';
import { projectToScreen, limitedDepthScale } from '../../gfx/projection.js';
import { celebrationOf, matchState, ball, type Celebration } from '../../game/state.js';
import { Reaction } from '../../game/players/reactions.js';
import {
  wantedHeadingOf,
  lookOf,
  turnedHeading,
  motionOf,
  hopOf,
  bodyStretchOf,
  liftOf,
} from './playerMotion.js';
import { playerLookOf } from './teamLook.js';
import { linearInterpolation, blinkFrame } from '../../utils/math.js';
import { isHoldingBall } from './serveBall.js';
import { gestures } from './reactions.js';
import { headingAlong, wrapHeading } from './heading.js';
import { drawingContext, createCanvas, contextOf } from '../../gfx/canvas.js';

const scaleStep = 10;

/**
 * Where the player is drawn: a stroke below the head at a far ball leans the body toward it;
 * a bump jolts it away from the partner.
 */
function bodyPositionOf(player: Player): Position {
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
function bumpJoltOf(player: Player): Readonly<Position> {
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
