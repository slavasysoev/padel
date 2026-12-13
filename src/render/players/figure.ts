import { type Player, Phase, Team, PoseKind } from '../../game/types.js';
import { type Position, directionTo } from '../../utils/geometry.js';
import { isServeStyle, isOverheadStyle } from '../../game/shots/shots.js';
import { type Gait, preparationOf, bodyPoseOf, reelingPoseOf } from './playerPose.js';
import { swingProgressOf, reactionShownOf } from './playerActs.js';
import { partnerOf } from '../../game/players/pair.js';
import { bump } from '../../config/players.js';
import { type HandSpot, characterSprite, freeHandSpot } from '../../gfx/character/sprite.js';
import {
  strideCycle,
  characterHeight,
  type Tumble,
  spriteGrid,
} from '../../gfx/character/types.js';
import { headYawToward } from '../../gfx/character/skeleton.js';
import { drawnSprite } from '../../gfx/character/drawnSprite.js';
import { SheetSize, sheetScales } from '../../gfx/character/sheets.js';
import { speedOf } from '../../game/courtGeometry.js';
import {
  playerMotion,
  longArmScale,
  embraceShift,
  fallMotion,
  shiverFps,
  colors,
  effects,
} from '../../config/render.js';
import { projectToScreen } from '../../gfx/projection.js';
import { pointOutcome, currentCelebration, matchState, ball } from '../../game/state.js';
import { Reaction } from '../../game/players/reactions.js';
import {
  wantedHeadingOf,
  lookOf,
  turnedHeading,
  motionOf,
  hopOf,
  type Hop,
  bodyStretchOf,
  liftOf,
} from './playerMotion.js';
import { playerLookOf } from './teamLook.js';
import { linearInterpolation, blinkFrame } from '../../utils/math.js';
import { isHoldingBall } from './serveBall.js';
import { fallLiftOf, headingDownOf, lieDownWayOf, lyingDownOf, tumbleOf } from './playerFall.js';
import { isDown } from '../../game/players/fall.js';
import { isAtMoment } from '../../game/players/pairMoments.js';
import { drawingContext, createCanvas, contextOf } from '../../gfx/canvas.js';
import { imageInLight } from '../../gfx/shade.js';
import { fillOf, keyOf } from '../../gfx/dither.js';
import type { Paint } from '../../config/palette.js';
import { hashPick } from '../../utils/random.js';
import { valueNoise } from '../../utils/noise.js';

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

/** Chest to chest the partners meet at the top of the jump; hugging, they stand close. */
function embraceShiftOf(player: Player, hop: Hop | null): number {
  const moment = currentCelebration() && pointOutcome.pairMoments.get(player);
  if (!moment?.spot || ![player, moment.partner].every(isAtMoment)) {
    return 0;
  }
  const closeness = hop ? Math.sin(hop.progress * Math.PI) : 1;
  return Math.sign(moment.partner.x - player.x) * embraceShift * closeness;
}

const noJolt = { x: 0, y: 0 } as const;

/** A bumped body jolts away from the partner and back, m. */
function bumpJoltOf(player: Player): Readonly<Position> {
  const { pose } = player;
  const partner = partnerOf(player);
  if (pose.kind !== PoseKind.Bump || !partner) {
    return noJolt;
  }
  const away = directionTo(partner, player);
  const jolt = bump.jolt * Math.sin((pose.remaining / bump.staggerTime) * Math.PI);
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
  if (isDown(player) || speedOf(player) < playerMotion.minStepSpeed) {
    return null;
  }
  return Math.floor(player.stridesRun * strideCycle.frames) % strideCycle.frames;
}

/** Computed once a frame: both the shadows and the player are drawn from it. */
export function figureOf(player: Player): Figure {
  // The near team is drawn from the big sheets, the far one from the small.
  const size = player.team === Team.First ? SheetSize.Near : SheetSize.Far;
  const scale = sheetScales[size];
  const afterPoint = currentCelebration();
  // A knee slide moves without stepping.
  const isSliding = reactionShownOf(player, afterPoint) === Reaction.KneeSlide;
  const gait: Gait = {
    strideFrame: isSliding ? null : strideFrameOf(player),
    preparation: preparationOf(player),
  };
  const look = lookOf(player, wantedHeadingOf(player, afterPoint, gait));
  if (player.swingRemaining > 0) {
    look.swingEndTime = matchState.time + player.swingRemaining;
  }
  if (isDown(player)) {
    look.downTime = matchState.time;
  }
  const lieDownWay = lieDownWayOf(player, afterPoint);
  const wantedHeading =
    headingDownOf(player, look.heading, lieDownWay) ?? wantedHeadingOf(player, afterPoint, gait);
  const heading = turnedHeading(look, wantedHeading);
  const tumble = lyingDownOf(look, afterPoint, lieDownWay) ?? tumbleOf(player, heading);
  const pose = {
    scale,
    ...motionOf(player, look, gait.strideFrame),
    ...bodyPoseOf(player, afterPoint, look, gait),
    tumble,
  };
  const { palette, appearance, drawn } = playerLookOf(player);
  const shown = {
    ...pose,
    headYaw: headYawOf(player, heading, tumble),
    armScale: player.effects.longArmsRemaining > 0 ? longArmScale : 1,
  };
  // A falling body is turned any way: only the code draws it.
  const sprite =
    (tumble ? null : drawnSprite(drawn, shown, size)) ??
    characterSprite(palette, appearance, shown);
  const hop = hopOf(player, afterPoint, gait);
  const position = bodyPositionOf(player);
  const [screenX, screenY] = projectToScreen(
    position.x + embraceShiftOf(player, hop),
    position.y,
    0,
  );
  const stretchY = bodyStretchOf(hop);
  const standingHeight = characterHeight * scale * stretchY;
  const lyingHeight = fallMotion.lyingHeight * scale;
  return {
    sprite,
    footX: Math.round(screenX) + shiverOf(player),
    footY: Math.round(screenY),
    scale,
    lift: Math.round((liftOf(hop) + fallLiftOf(player, tumble)) * scale),
    stretchY,
    height: Math.round(linearInterpolation(standingHeight, lyingHeight, tumble?.share ?? 0)),
    freeHand: isHoldingBall(player) ? freeHandSpot(appearance, pose) : null,
  };
}

/** In play the eyes follow the ball, unless the body is down or reeling. */
function headYawOf(player: Player, heading: number, tumble: Tumble | undefined): number {
  const isInPlay = matchState.phase === Phase.Rally || matchState.phase === Phase.Serve;
  if (!isInPlay || tumble || isDown(player) || isHoldingBall(player) || reelingPoseOf(player)) {
    return 0;
  }
  return headYawToward(heading, ball.x - player.x, ball.y - player.y);
}

/** A frozen body shivers a pixel from side to side. */
function shiverOf(player: Player): number {
  if (player.effects.slowRemaining <= 0) {
    return 0;
  }
  return blinkFrame(matchState.time, shiverFps) === 0 ? -1 : 1;
}

/** Draws the figure's sprite (or its silhouette) with the feet at (0, 0) of the current transform. */
export function drawFigureImage(figure: Figure, image: HTMLCanvasElement): void {
  const stretchX = 1 / figure.stretchY;
  drawingContext.drawImage(
    imageInLight(image),
    -Math.round(spriteGrid.originX * stretchX),
    -figure.lift - Math.round(spriteGrid.originY * figure.stretchY),
    Math.round(image.width * stretchX),
    Math.round(image.height * figure.stretchY),
  );
}

/** paint → sprite → its silhouette. */
const silhouettes = new Map<string, WeakMap<HTMLCanvasElement, HTMLCanvasElement>>();

/** The sprite filled with one paint (the shadow's color by default), cached per sprite and paint. */
export function silhouetteOf(
  sprite: HTMLCanvasElement,
  paint: Paint = colors.shadowSolid,
): HTMLCanvasElement {
  const key = keyOf(paint);
  let byColor = silhouettes.get(key);
  if (!byColor) {
    byColor = new WeakMap();
    silhouettes.set(key, byColor);
  }
  let silhouette = byColor.get(sprite);
  if (!silhouette) {
    silhouette = createCanvas(sprite.width, sprite.height);
    const context = contextOf(silhouette);
    context.drawImage(sprite, 0, 0);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = fillOf(paint);
    context.fillRect(0, 0, sprite.width, sprite.height);
    byColor.set(sprite, silhouette);
  }
  return silhouette;
}

/** The size of a clump of frost, pixels of the sprite. */
const frostClump = 3;
/** sprite → the sprite iced over. */
const frosted = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** The ice crystals laid over any body: painted once. */
let frostTexture: HTMLCanvasElement | null = null;

/** Clumps of crystals over a sprite's size, more of them lower down. */
function paintFrost(width: number, height: number): HTMLCanvasElement {
  const texture = createCanvas(width, height);
  const context = contextOf(texture);
  const { colors: ice } = effects.frostPatch;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (valueNoise(x / frostClump, y / frostClump) < (y / height) ** 2) {
        context.fillStyle = hashPick(ice, x, y);
        context.fillRect(x, y, 1, 1);
      }
    }
  }
  return texture;
}

/** The sprite with ice crystals on it, thicker toward the feet; cached per sprite. */
export function frostedOf(sprite: HTMLCanvasElement): HTMLCanvasElement {
  let iced = frosted.get(sprite);
  if (!iced) {
    frostTexture ??= paintFrost(sprite.width, sprite.height);
    iced = createCanvas(sprite.width, sprite.height);
    const context = contextOf(iced);
    context.drawImage(sprite, 0, 0);
    // Only on the body.
    context.globalCompositeOperation = 'source-atop';
    context.drawImage(frostTexture, 0, 0);
    frosted.set(sprite, iced);
  }
  return iced;
}
