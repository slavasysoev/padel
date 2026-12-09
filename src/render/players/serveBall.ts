// Before the serve the ball is in the server's free hand. The game keeps it where it is struck, so
// it is drawn apart from there until the racket meets it.
import { serve } from '../../config/shots.js';
import type { HandSpot } from '../../gfx/character/sprite.js';
import { projectToScreen } from '../../gfx/projection.js';
import { ball, matchState, rallyState } from '../../game/state.js';
import { Phase, type Player } from '../../game/types.js';
import { linearInterpolation } from '../../utils/math.js';
import type { Position } from '../../utils/geometry.js';

/**
 * Where on screen the ball is drawn, and the floor under it. `depth` — where it goes among the
 * things drawn by depth; null — where the game's ball would.
 */
export type ServeBall = {
  x: number;
  y: number;
  floorY: number;
  depth: Position | null;
};

/** The server's feet on screen and the free hand from them. */
export type Holder = { footX: number; footY: number; freeHand: HandSpot };

/** How much nearer or farther than the body the held ball is drawn, m. */
const handDepth = 0.01;

/**
 * No ball to be seen: the intro before the match, the high five before it is taken out, or a
 * training pause for a new lesson.
 */
export function isBallAway(): boolean {
  const isTrainingBallAway =
    matchState.phase === Phase.TrainingPause && matchState.pendingResult?.kind === 'attempt';
  return matchState.phase === Phase.Intro || rallyState.highFive !== null || isTrainingBallAway;
}

/** Whether the ball is the player's to hold: going to serve (past the high five), or serving. */
export function isHoldingBall(player: Player): boolean {
  const isBeforeServe = matchState.phase === Phase.Walk || matchState.phase === Phase.Serve;
  return isBeforeServe && !rallyState.highFive && player === rallyState.server;
}

/**
 * Walking and charging, the ball lies in the hand; waiting, it bounces between the hand and the
 * floor; released, it drops from the hand and comes up to where the racket strikes it.
 */
export function serveBallOf(server: Player, holder: Holder): ServeBall {
  const { footX, footY, freeHand } = holder;
  const handX = footX + freeHand.x;
  const handY = footY + freeHand.y;
  // A hand on the far side of the body is between the camera and the ball.
  const depth = {
    x: server.x,
    y: server.y + (freeHand.depth < 0 ? -handDepth : handDepth),
  };
  const release = matchState.phase === Phase.Serve ? rallyState.serveRelease : null;
  if (!release) {
    const isBouncing = matchState.phase === Phase.Serve && !server.isCharging;
    const height = isBouncing ? ball.z / serve.tossAmplitude : 1;
    return { x: handX, y: linearInterpolation(footY, handY, height), floorY: footY, depth };
  }
  const way = Math.min(1, release.elapsed / (serve.dropTime + serve.riseTime));
  const [strikeX, strikeFloorY] = projectToScreen(ball.x, ball.y, 0);
  const floorY = linearInterpolation(footY, strikeFloorY, way);
  const x = linearInterpolation(handX, strikeX, way);
  if (release.elapsed < serve.dropTime) {
    return { x, y: linearInterpolation(floorY, handY, ball.z / serve.holdZ), floorY, depth };
  }
  const strikeY = projectToScreen(ball.x, ball.y, serve.height)[1];
  const y = linearInterpolation(floorY, strikeY, ball.z / serve.height);
  return { x, y, floorY, depth: null };
}
