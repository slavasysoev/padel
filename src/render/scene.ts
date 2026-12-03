import { cameraPan } from '../config/camera.js';
import { backWallHeight, courtLength, courtWidth, netHeight, netY } from '../config/court.js';
import { playerPalettes } from '../config/palettes.js';
import { swingTime } from '../config/players.js';
import {
  ballShadowHighZ,
  bigBallDepthScale,
  bounceMarkAlpha,
  colors,
  hops,
  playerScale,
  type ShadowCaster,
  walkAnimationFps,
} from '../config/render.js';
import {
  characterHeight,
  characterSprite,
  spriteGrid,
  Stance,
  SwingPose,
} from '../gfx/characterSprites.js';
import { contextOf, createCanvas, drawingContext, renderOffscreen } from '../gfx/canvas.js';
import { Align, drawText } from '../gfx/font.js';
import {
  drawBitmap,
  drawFoliage,
  drawLine,
  drawRectangle,
  drawSprite,
  fillEllipse,
  fillPolygon,
  type Blob,
} from '../gfx/primitives.js';
import {
  crossCourtWall,
  depthScale,
  limitedDepthScale,
  projectToScreen,
} from '../gfx/projection.js';
import { ballSprites, markerSprite } from '../gfx/sprites.js';
import { chargeHint, serve } from '../config/shots.js';
import { chargeFraction } from '../game/charge.js';
import { chargeHintRange } from '../game/chargeHint.js';
import { handSignOf } from '../game/geometry.js';
import { servePlan } from '../game/serve.js';
import { isOverheadStyle } from '../game/shots.js';
import { ball, displayState, matchState, rallyState, timeSinceLastHit } from '../game/state.js';
import { GameMode, Phase, SwingStyle, type Player } from '../game/types.js';
import type { Point } from '../utils/geometry.js';
import { blinkFrame } from '../utils/math.js';
import { seededRandom } from '../utils/random.js';
import { light } from './lighting.js';

const markerBobFps = 4;
const landingBlinkFps = 8;
/** Swing progress at which the racket comes forward, and the follow-through starts. */
const frontPhase = 0.3;
const followPhase = 0.7;
const walkFrames = 4;
const scaleStep = 10;
/** Gaps above the head: the human marker, the player number, the charge bar. */
const markerGap = 7;
const playerNumberGap = 10;
const chargeBarGap = 6;
const chargeBarWidth = 16;
const chargeBarFrameHeight = 4;
const ballShadowRadius = 2;
const bounceMarkHalfWidth = 2;
const landingMarkX = 3;
/** Serve aim line dashes, pixels. */
const aimDash = { drawn: 3, skipped: 2 };

const netPostOverhang = 0.1;
const netPostHeight = 1.0;
/** Net post in pixels: outlined, 2 wide inside. */
const netPostOutlineWidth = 4;
const netTapeThickness = 2;
const nearWallBaseZ = 0.05;
const nearWallFrameThickness = 2;

const foregroundSeed = 5;
/** Bushes in the bottom corners, screen pixels; the flowers are scattered over them. */
const cornerBushes: Blob[][] = [
  [
    { x: 18, y: 352, radius: 26 },
    { x: 58, y: 362, radius: 22 },
    { x: -6, y: 330, radius: 20 },
    { x: 92, y: 370, radius: 16 },
  ],
  [
    { x: 628, y: 340, radius: 28 },
    { x: 590, y: 362, radius: 22 },
    { x: 556, y: 372, radius: 15 },
  ],
];
const flowersPerBush = 6;
const flowerSpread = 0.7;
/** Flowers grow on the upper part of a bush: how far below its center they may be, in radii. */
const flowerLowest = 0.3;

const ballPalette = { o: colors.outline, y: colors.ball, s: colors.ballShade, w: colors.ballGlint };

let netLayer: HTMLCanvasElement | null = null;
let foregroundLayer: HTMLCanvasElement | null = null;

function bakeWithPanMargin(draw: () => void): HTMLCanvasElement {
  return renderOffscreen(draw, cameraPan.marginX, cameraPan.marginY);
}

function drawLayer(layer: HTMLCanvasElement): void {
  drawingContext.drawImage(layer, -cameraPan.marginX, -cameraPan.marginY);
}

/** The net is drawn between the halves when sorting by depth. */
export function drawNet(): void {
  netLayer ??= bakeWithPanMargin(() => {
    const quad = crossCourtWall(netY, netHeight);
    const [, , topRight, topLeft] = quad;
    fillPolygon(quad, colors.netFill);
    fillPolygon(quad, colors.netMesh, (x, y) => (x + y) % 2 === 0);
    drawLine(topLeft, topRight, colors.netTape, netTapeThickness);
    drawLine(
      [topLeft[0], topLeft[1] + netTapeThickness],
      [topRight[0], topRight[1] + netTapeThickness],
      colors.netTapeShade,
    );
    for (const x of [-netPostOverhang, courtWidth + netPostOverhang]) {
      const [bottomX, bottomY] = projectToScreen(x, netY, 0);
      const top = projectToScreen(x, netY, netPostHeight)[1];
      drawRectangle(bottomX - 2, top - 1, netPostOutlineWidth, bottomY - top + 2, colors.outline);
      drawRectangle(bottomX - 1, top, 2, bottomY - top, colors.netPost);
    }
  });
  drawLayer(netLayer);
}

/** Near glass (frame only) and the bushes in the bottom corners, in front of everything. */
export function drawForeground(): void {
  foregroundLayer ??= bakeWithPanMargin(() => {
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
    const random = seededRandom(foregroundSeed);
    for (const bushes of cornerBushes) {
      drawFoliage(bushes, colors.hedge);
    }
    for (const bushes of cornerBushes) {
      for (const bush of bushes) {
        for (let index = 0; index < flowersPerBush; index++) {
          const x = bush.x + (random() * 2 - 1) * bush.radius * flowerSpread;
          const below = random() * (1 + flowerLowest) - 1;
          const y = bush.y + below * bush.radius * flowerSpread;
          drawRectangle(x, y, 2, 2, colors.flowers[index % colors.flowers.length]);
          drawRectangle(x, y - 1, 1, 1, colors.flowerGlint);
        }
      }
    }
  });
  drawLayer(foregroundLayer);
}

/**
 * Racket and legs for the swing. The serve by the padel rules: knees bent and the racket low
 * behind while charging and while the dropped ball falls; on its bounce a step in and an
 * underhand swing. A bandeja and a smash are hit overhead.
 */
function bodyPoseOf(player: Player): { swing: SwingPose; stance: Stance } {
  if (player === rallyState.server && matchState.phase === Phase.Serve) {
    const release = rallyState.serveRelease;
    if (release && release.elapsed >= serve.dropTime) {
      return { swing: SwingPose.LowHit, stance: Stance.Lunge };
    }
    if (release || player.isCharging) {
      return { swing: SwingPose.LowBack, stance: Stance.Crouch };
    }
    return { swing: SwingPose.Rest, stance: Stance.Stand };
  }
  if (player.swingRemaining <= 0) {
    return { swing: SwingPose.Rest, stance: isReady(player) ? Stance.Crouch : Stance.Stand };
  }
  const progress = swingProgressOf(player);
  const style = player.swingStyle;
  if (style === SwingStyle.Serve) {
    return {
      swing: progress < followPhase ? SwingPose.LowHit : SwingPose.Follow,
      stance: Stance.Lunge,
    };
  }
  if (isOverheadStyle(style)) {
    // The smash pushes off and lands with knees bent, and is stretched out in the air.
    const isInAir = progress >= frontPhase && progress < followPhase;
    const stance = style === SwingStyle.Smash && !isInAir ? Stance.Crouch : Stance.Stand;
    if (progress < frontPhase) {
      return { swing: SwingPose.OverBack, stance };
    }
    return { swing: progress < followPhase ? SwingPose.OverHit : SwingPose.Follow, stance };
  }
  if (progress < frontPhase) {
    return { swing: SwingPose.Back, stance: Stance.Stand };
  }
  const hasLunge = player.lungeX !== 0 || player.lungeY !== 0;
  return {
    swing: progress < followPhase ? SwingPose.Hit : SwingPose.Follow,
    stance: hasLunge ? Stance.Lunge : Stance.Stand,
  };
}

/** Standing still during play: knees bent, ready for the ball. */
function isReady(player: Player): boolean {
  return (matchState.phase === Phase.Rally || matchState.phase === Phase.Serve) && !player.isMoving;
}

function swingProgressOf(player: Player): number {
  return 1 - player.swingRemaining / swingTime;
}

type Hop = { progress: number; shape: { height: number; squash: number; stretch: number } };

/**
 * The player's hop off the floor, if any: the smash jump, an arc over the swing, or the split
 * step, a hop as the opponent hits. Progress runs 0..1 from takeoff to landing.
 */
function hopOf(player: Player): Hop | null {
  if (player.swingRemaining > 0) {
    return player.swingStyle === SwingStyle.Smash
      ? { progress: swingProgressOf(player), shape: hops.smash }
      : null;
  }
  const sinceOpponentHit = timeSinceLastHit();
  const { splitStep } = hops;
  if (
    matchState.phase !== Phase.Rally ||
    player.team === rallyState.lastHitTeam ||
    sinceOpponentHit >= splitStep.duration
  ) {
    return null;
  }
  return { progress: sinceOpponentHit / splitStep.duration, shape: splitStep };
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

/** Where the player is drawn: a ground stroke at a far ball leans the body toward it. */
function bodyPositionOf(player: Player): { x: number; y: number } {
  if (player.swingRemaining <= 0 || player.swingStyle !== SwingStyle.Ground) {
    return player;
  }
  const lean = Math.sin(swingProgressOf(player) * Math.PI);
  return { x: player.x + player.lungeX * lean, y: player.y + player.lungeY * lean };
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
};

/** Frame of the walk cycle, 0..3, while the player moves. */
export function walkFrameOf(player: Player): number {
  return Math.floor(player.walkAnimationElapsed * walkAnimationFps) % walkFrames;
}

/** Computed once a frame: both the shadows and the player are drawn from it. */
export function figureOf(player: Player): Figure {
  const position = bodyPositionOf(player);
  const [screenX, screenY] = projectToScreen(position.x, position.y, 0);
  const depth = limitedDepthScale(player.y, playerScale);
  const scale = Math.round(depth * scaleStep) / scaleStep;
  const sprite = characterSprite(playerPalettes[player.team][player.indexInTeam], {
    scale,
    legPhase: player.isMoving ? walkFrameOf(player) : 0,
    ...bodyPoseOf(player),
    facesCamera: player.team === 1,
    hand: handSignOf(player),
  });
  const hop = hopOf(player);
  return {
    sprite,
    footX: Math.round(screenX),
    footY: Math.round(screenY),
    scale,
    lift: Math.round(liftOf(hop) * scale),
    stretchY: bodyStretchOf(hop),
  };
}

/** Draws the figure's sprite (or its silhouette) with the feet at (0, 0) of the current transform. */
function drawFigureImage(figure: Figure, image: HTMLCanvasElement): void {
  const stretchX = 1 / figure.stretchY;
  drawingContext.drawImage(
    image,
    -Math.round(spriteGrid.originX * stretchX),
    -figure.lift - Math.round(spriteGrid.originY * figure.stretchY),
    Math.round(image.width * stretchX),
    Math.round(image.height * figure.stretchY),
  );
}

const silhouettes = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

/** The sprite filled with the shadow color, cached per sprite. */
function silhouetteOf(sprite: HTMLCanvasElement): HTMLCanvasElement {
  let silhouette = silhouettes.get(sprite);
  if (!silhouette) {
    silhouette = createCanvas(sprite.width, sprite.height);
    const context = contextOf(silhouette);
    context.drawImage(sprite, 0, 0);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = colors.shadowSolid;
    context.fillRect(0, 0, sprite.width, sprite.height);
    silhouettes.set(sprite, silhouette);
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
  const [bottomLeft, bottomRight, topRight, topLeft] = crossCourtWall(netY, netHeight);
  const tapeLeft = shadowOnFloor(bottomLeft, bottomLeft[1] - topLeft[1], caster);
  const tapeRight = shadowOnFloor(bottomRight, bottomRight[1] - topRight[1], caster);
  drawingContext.globalAlpha = caster.alpha;
  fillPolygon([bottomLeft, bottomRight, tapeRight, tapeLeft], netShadowFill());
  drawLine(tapeLeft, tapeRight, colors.shadowSolid);
  drawingContext.globalAlpha = 1;
}

/** The ball's shadow falls as far from the spot under it as the ball is high. */
function drawBallShadow(caster: ShadowCaster): void {
  const under = projectToScreen(ball.x, ball.y, 0);
  const height = under[1] - projectToScreen(ball.x, ball.y, ball.z)[1];
  const [x, y] = shadowOnFloor(under, height, caster);
  drawingContext.globalAlpha = caster.alpha;
  fillEllipse(x, y, ball.z > ballShadowHighZ ? 1 : ballShadowRadius, 1, colors.shadowSolid);
  drawingContext.globalAlpha = 1;
}

export function drawPlayer(player: Player, figure: Figure): void {
  const { footX, footY, scale, stretchY } = figure;
  drawingContext.save();
  drawingContext.translate(footX, footY);
  drawFigureImage(figure, figure.sprite);
  drawingContext.restore();

  const top = footY - figure.lift - Math.round(characterHeight * scale * stretchY);
  if (player.humanNumber > 0) {
    drawHumanMarker(player, footX, top);
  }
  if (player.isCharging) {
    drawChargeBar(player, footX, top);
  }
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

export function drawBall(): void {
  const [x, y] = projectToScreen(ball.x, ball.y, ball.z);
  const sprite = depthScale(ball.y) > bigBallDepthScale ? ballSprites.big : ballSprites.small;
  drawSprite(
    sprite,
    ballPalette,
    Math.round(x) - Math.floor(sprite.length / 2),
    Math.round(y) - sprite.length,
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
    colors.serveAim,
    1,
    aimDash,
  );
}

/** Shadows, bounce marks and the landing marker — everything lying on the floor. */
export function drawGroundLayer(figures: readonly Figure[]): void {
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
    drawBallShadow(caster);
  }

  drawServeAim();

  if (displayState.landing && blinkFrame(matchState.time, landingBlinkFps) === 0) {
    const [x, y] = projectToScreen(displayState.landing[0], displayState.landing[1], 0);
    for (const [offsetX, offsetY] of [
      [-landingMarkX, -1],
      [landingMarkX, -1],
      [-landingMarkX, 1],
      [landingMarkX, 1],
    ]) {
      drawRectangle(x + offsetX, y + offsetY, 1, 1, colors.landingMark);
    }
  }
}
