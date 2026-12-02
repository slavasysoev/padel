import { backWallHeight, courtLength, netHeight, netY } from '../config/court.js';
import { playerPalettes } from '../config/palettes.js';
import { swingTime } from '../config/players.js';
import { ballShadowHighZ, bounceMarkAlpha, colors } from '../config/render.js';
import { drawText } from '../gfx/font.js';
import { drawBitmap, drawLine, drawRectangle, drawSprite, fillPolygon } from '../gfx/primitives.js';
import { crossCourtWall, projectToScreen } from '../gfx/projection.js';
import {
  bodyBack,
  bodyFront,
  bodyHeight,
  bodyWidth,
  legSprites,
  markerSprite,
  racketSideways,
  racketUpright,
  walkAnimationFps,
} from '../gfx/sprites.js';
import { chargeFraction } from '../game/charge.js';
import { handSignOf } from '../game/geometry.js';
import { ball, displayState, matchState } from '../game/state.js';
import { GameMode, type Player } from '../game/types.js';

const playerHeadroom = 3;
const playerHeight = bodyHeight + playerHeadroom;
const markerBobFps = 4;
const landingBlinkFps = 8;
const racketRestX = 5;
const racketSwingX = 7;
const racketY = 3;
const frontPhase = 0.3;
const followPhase = 0.7;
const racketHitOffsetX = 6;
const chargeBarOffsetY = 20;
const chargeBarWidth = 16;
const chargeBarFrameHeight = 4;
const markerTop = 6;
const playerNumberOffsetY = 14;
const ballSize = 3;
const playerShadowX = 3;
const playerShadowWidth = 7;
const shadowWidth = 3;
const markWidth = 3;
const landingMarkX = 2;

/** The net is drawn between the halves when sorting by depth. */
export function drawNet(): void {
  const quad = crossCourtWall(netY, netHeight);
  const [bottomLeft, bottomRight, topRight, topLeft] = quad;
  fillPolygon(quad, colors.netFill);
  fillPolygon(quad, colors.netMesh, (x, y) => (x + y) % 2 === 0);
  drawLine(topLeft, topRight, colors.netTape);
  drawLine([topLeft[0], topLeft[1] + 1], [topRight[0], topRight[1] + 1], colors.netTapeShade);
  for (const [bottom, top] of [
    [bottomLeft, topLeft],
    [bottomRight, topRight],
  ]) {
    drawRectangle(bottom[0] - 1, top[1] - 1, 2, bottom[1] - top[1] + 2, colors.netPost);
  }
}

/** Near glass — almost transparent, frame only. */
export function drawNearWall(): void {
  const quad = crossCourtWall(courtLength, backWallHeight);
  const [bottomLeft, bottomRight, topRight, topLeft] = quad;
  fillPolygon(quad, colors.nearGlass);
  drawLine(topLeft, topRight, colors.nearGlassFrame);
  drawLine(bottomLeft, topLeft, colors.nearGlassFrame);
  drawLine(bottomRight, topRight, colors.nearGlassFrame);
  drawLine(
    [bottomLeft[0], bottomLeft[1] + 1],
    [bottomRight[0], bottomRight[1] + 1],
    colors.wallFrame,
  );
}

export function drawPlayer(player: Player): void {
  const [screenX, screenY] = projectToScreen(player.x, player.y, 0);
  const footX = Math.round(screenX);
  const footY = Math.round(screenY);
  const top = footY - playerHeight;
  const left = footX - Math.floor(bodyWidth / 2);
  const palette = playerPalettes[player.team][player.indexInTeam];
  const body = player.team === 0 ? bodyBack : bodyFront;
  const legs = player.isMoving
    ? legSprites[1 + (Math.floor(player.walkAnimationTime * walkAnimationFps) % 2)]
    : legSprites[0];

  drawSprite(body, palette, left, top);
  drawSprite(legs, palette, left, top + bodyHeight);
  drawRacket(player, palette, footX, top);
  if (player.humanNumber > 0) {
    drawHumanMarker(player, footX, top);
  }
  if (player.isCharging) {
    drawChargeBar(player, footX, top);
  }
}

/** Racket: at rest by the hand, then backswing, hit in front of the body, and follow-through. */
function drawRacket(
  player: Player,
  palette: Record<string, string>,
  footX: number,
  top: number,
): void {
  const hand = handSignOf(player);
  const phase = player.swingRemaining > 0 ? 1 - player.swingRemaining / swingTime : -1;
  if (phase < 0) {
    drawSprite(racketUpright, palette, footX + hand * racketRestX - 2, top + 1);
  } else if (phase < frontPhase) {
    drawSprite(racketUpright, palette, footX + hand * racketSwingX - 2, top + racketY);
  } else if (phase < followPhase) {
    const lift = player.swingIsLob ? 2 : 0;
    drawSprite(
      racketSideways,
      palette,
      hand > 0 ? footX - racketHitOffsetX : footX,
      top + racketY + lift,
      hand < 0,
    );
  } else {
    drawSprite(racketUpright, palette, footX - hand * racketRestX - 2, top - 1);
  }
}

function drawChargeBar(player: Player, footX: number, top: number): void {
  const fraction = chargeFraction(player);
  const x = Math.round(footX - chargeBarWidth / 2);
  const y = top - chargeBarOffsetY;
  drawRectangle(x - 1, y - 1, chargeBarWidth + 2, chargeBarFrameHeight, colors.textShadow);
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
  drawBitmap(markerSprite, color, footX - 2, top - markerTop + bob);
  if (matchState.mode === GameMode.DoublesTwoHumans) {
    drawText(
      String(player.humanNumber),
      footX,
      top - playerNumberOffsetY + bob,
      color,
      1,
      'center',
    );
  }
}

export function drawBall(): void {
  const [x, y] = projectToScreen(ball.x, ball.y, ball.z);
  drawRectangle(x - 1, y - 2, ballSize, ballSize, colors.ballShade);
  drawRectangle(x, y - 2, 1, ballSize, colors.ball);
  drawRectangle(x - 1, y - 1, ballSize, 1, colors.ball);
  drawRectangle(x, y - 2, 1, 1, colors.ballGlint);
}

/** Shadows, bounce marks and the landing marker — everything lying on the floor. */
export function drawGroundLayer(): void {
  for (const player of matchState.players) {
    const [x, y] = projectToScreen(player.x, player.y, 0);
    drawRectangle(x - playerShadowX, y - 1, playerShadowWidth, 2, colors.playerShadow);
  }

  const [ballX, ballY] = projectToScreen(ball.x, ball.y, 0);
  const shadow = ball.z > ballShadowHighZ ? colors.ballShadowHigh : colors.ballShadow;
  drawRectangle(ballX - 1, ballY, shadowWidth, 1, shadow);

  for (const mark of displayState.marks) {
    const [x, y] = projectToScreen(mark.x, mark.y, 0);
    drawRectangle(
      x - 1,
      y,
      markWidth,
      1,
      `rgba(255,255,255,${(mark.life * bounceMarkAlpha).toFixed(2)})`,
    );
  }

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
