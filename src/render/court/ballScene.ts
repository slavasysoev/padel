import {
  colors,
  type ShadowCaster,
  ballShadowHighZ,
  bigBallDepthScale,
} from '../../config/render.js';
import { type Ball, Phase } from '../../game/types.js';
import type { ServeBall } from '../players/serveBall.js';
import { projectToScreen, depthScale, isBehindGround } from '../../gfx/projection.js';
import { shadowOnFloor } from './shadows.js';
import { drawingContext } from '../../gfx/canvas.js';
import {
  fillEllipse,
  drawRectangle,
  drawSprite,
  drawLine,
  drawCross,
  drawFloorRing,
} from '../../gfx/primitives.js';
import { matchState, ball, rallyState, isTraining } from '../../game/state.js';
import { canHit, isAimingShot, rallyAimX } from '../../game/shots/shots.js';
import { ballRows } from './ballLook.js';
import { servePlan } from '../../game/shots/serve.js';
import { serve, humanAim } from '../../config/shots.js';
import { netY } from '../../config/court.js';
import { groundFarY } from '../../config/venue.js';
import { forwardOf } from '../../game/geometry.js';
import { currentTarget, targetSpot } from '../../game/match/training.js';

const ballShadowRadius = 2;
/** Half the width of the cross under the ball, pixels. */
const ballMarkArm = 2;
/** Serve aim line dashes, pixels. */
const aimDash = { drawn: 3, skipped: 2 };
/** Dots of the training target's outer ring, and of the inner one at half its radius. */
const targetRingPoints = 48;

/** The bubble around a slowed ball; how far it hangs below the ball, pixels. */
const bubbleRows = [
  '...ooooo...',
  '..o.....o..',
  '.o.ww....o.',
  'o..w......o',
  'o.........o',
  'o.........o',
  'o.........o',
  'o.........o',
  '.o.......o.',
  '..o.....o..',
  '...ooooo...',
];
const bubbleBelowBall = 3;

const ballPalette = { o: colors.outline, y: colors.ball, s: colors.ballShade, w: colors.ballGlint };

/** The ball's shadow falls as far from the spot under it as the ball is high; past the ground there is none. */
export function drawBallShadow(
  caster: ShadowCaster,
  drawn: Ball,
  heldBall: ServeBall | null = null,
): void {
  if (drawn.y < groundFarY) {
    return;
  }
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
export function drawBallMark(): void {
  if (matchState.phase !== Phase.Rally || ball.isOut) {
    return;
  }
  const isInReach = matchState.players.some((player) => player.controls && canHit(player));
  const [x, y] = projectToScreen(ball.x, ball.y, 0);
  const color = isInReach ? colors.ballMarkInReach : colors.ballMark;
  drawRectangle(x - ballMarkArm, y, ballMarkArm * 2 + 1, 1, color);
  drawRectangle(x, y - 1, 1, ballMarkArm + 1, color);
}

/** The ball, or the decoy flying with it. */
export function drawBall(drawn: Ball = ball, heldBall: ServeBall | null = null): void {
  if (isBehindGround(drawn)) {
    return;
  }
  const [x, y] = heldBall ? [heldBall.x, heldBall.y] : projectToScreen(drawn.x, drawn.y, drawn.z);
  const isNear = depthScale(drawn.y) > bigBallDepthScale;
  if (drawn.pace < 1) {
    drawBubble(Math.round(x), Math.round(y));
  }
  const rows = ballRows(drawn, isNear, matchState.time, drawn === ball);
  drawSprite(
    rows,
    ballPalette,
    Math.round(x) - Math.floor(rows[0].length / 2),
    Math.round(y) - rows.length,
  );
}

/** Around the ball standing on (x, bottom), a glint at its top left. */
function drawBubble(x: number, bottom: number): void {
  const left = x - Math.floor(bubbleRows[0].length / 2);
  const top = bottom - bubbleRows.length + bubbleBelowBall;
  drawSprite(bubbleRows, { o: colors.bubble, w: colors.bubbleGlint }, left, top);
}

/** Dashed line on the floor from a human server's ball in the aimed direction. */
export function drawServeAim(): void {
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

/** The training lesson's target on the opponent's floor: a missed one stays beside the bounce mark. */
export function drawTrainingTarget(): void {
  const target = isTraining() ? currentTarget() : null;
  if (!target) {
    return;
  }
  const { x, y } = targetSpot(target);
  drawFloorRing(x, y, target.radius, targetRingPoints, [colors.accent], 2);
  drawFloorRing(x, y, target.radius / 2, targetRingPoints / 2, [colors.accent]);
}

/** A cross on the opponents' floor where each human aiming a rally shot is aiming. */
export function drawRallyAims(): void {
  if (matchState.phase !== Phase.Rally) {
    return;
  }
  for (const player of matchState.players) {
    if (player.controls && isAimingShot(player)) {
      const [x, y] = projectToScreen(
        rallyAimX(player.aimSide),
        netY + forwardOf(player.team) * humanAim.depth,
        0,
      );
      drawCross(Math.round(x), Math.round(y), colors.aim);
    }
  }
}
