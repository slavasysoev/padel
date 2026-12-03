import { cameraPan } from '../config/camera.js';
import { backWallHeight, courtLength, courtWidth, netHeight, netY } from '../config/court.js';
import { playerPalettes } from '../config/palettes.js';
import { swingTime } from '../config/players.js';
import {
  ballShadowHighZ,
  bigBallDepthScale,
  bounceMarkAlpha,
  colors,
  playerScale,
  walkAnimationFps,
} from '../config/render.js';
import {
  characterHeight,
  characterSprite,
  spriteGrid,
  type SwingPose,
} from '../gfx/characterSprites.js';
import { drawingContext, renderOffscreen } from '../gfx/canvas.js';
import { drawText } from '../gfx/font.js';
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
import { crossCourtWall, depthScale, projectToScreen } from '../gfx/projection.js';
import { ballSprites, markerSprite } from '../gfx/sprites.js';
import { serve } from '../config/shots.js';
import { chargeFraction } from '../game/charge.js';
import { chargeHintRange } from '../game/chargeHint.js';
import { handSignOf } from '../game/geometry.js';
import { servePlan } from '../game/serve.js';
import { ball, displayState, matchState, rallyState } from '../game/state.js';
import { GameMode, type Player } from '../game/types.js';
import { seededRandom } from '../utils/random.js';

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
const playerShadowRadius = 8;
const playerShadowHeight = 2;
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

function swingPoseOf(player: Player): SwingPose {
  if (player.swingRemaining <= 0) {
    return 'rest';
  }
  const progress = 1 - player.swingRemaining / swingTime;
  if (progress < frontPhase) {
    return 'back';
  }
  return progress < followPhase ? 'hit' : 'follow';
}

export function drawPlayer(player: Player): void {
  const [screenX, screenY] = projectToScreen(player.x, player.y, 0);
  const footX = Math.round(screenX);
  const footY = Math.round(screenY);
  const depth = Math.min(
    playerScale.max,
    Math.max(playerScale.min, depthScale(player.y) * playerScale.boost),
  );
  const scale = Math.round(depth * scaleStep) / scaleStep;
  const sprite = characterSprite(playerPalettes[player.team][player.indexInTeam], {
    scale,
    legPhase: player.isMoving
      ? Math.floor(player.walkAnimationTime * walkAnimationFps) % walkFrames
      : 0,
    swing: swingPoseOf(player),
    facesCamera: player.team === 1,
    hand: handSignOf(player),
  });
  drawingContext.drawImage(sprite, footX - spriteGrid.originX, footY - spriteGrid.originY);

  const top = footY - Math.round(characterHeight * scale);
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
  const hint = chargeHintRange(player);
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

function drawHumanMarker(player: Player, footX: number, top: number): void {
  const color = colors.humanMarker[player.humanNumber - 1];
  const bob = Math.floor(matchState.time * markerBobFps) % 2;
  drawBitmap(markerSprite, color, footX - 2, top - markerGap + bob);
  if (matchState.mode === GameMode.DoublesTwoHumans) {
    drawText(
      String(player.humanNumber),
      footX,
      top - markerGap - playerNumberGap + bob,
      color,
      1,
      'center',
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
  if (matchState.phase !== 'serve' || !rallyState.server?.controls) {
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
export function drawGroundLayer(): void {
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

  for (const player of matchState.players) {
    const [x, y] = projectToScreen(player.x, player.y, 0);
    const radius = Math.round(playerShadowRadius * depthScale(player.y));
    fillEllipse(x, y, radius, playerShadowHeight, colors.shadow);
  }

  const [ballX, ballY] = projectToScreen(ball.x, ball.y, 0);
  const shadowRadius = ball.z > ballShadowHighZ ? 1 : ballShadowRadius;
  fillEllipse(ballX, ballY, shadowRadius, 1, colors.shadow);

  drawServeAim();

  if (displayState.landing && Math.floor(matchState.time * landingBlinkFps) % 2 === 0) {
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
