// Where a player may stand: on their half, in the court or beside it, through the doorway in
// the side walls, short of the net; running into a wall, they brace against it.
import type { Position } from '../../utils/geometry.js';
import { cueSound } from '../sounds.js';
import {
  centerX,
  courtLength,
  courtWidth,
  netHeight,
  netY,
  sideOpening,
} from '../../config/court.js';
import { besideCourtReach, netMargin, wallMargin, wallTouch } from '../../config/players.js';
import { SoundName } from '../../config/sounds.js';
import { clamp } from '../../utils/math.js';
import { alongWall, isBackWall, paneAt, shakePane } from '../ball/glass.js';
import { forwardOf, isBesideCourt, teams, yFromNet } from '../courtGeometry.js';
import { frameOutput, matchState } from '../state.js';
import { CourtWall, GameEventKind, Phase, type Player, Team } from '../types.js';

/** -1 — beside the court past the left wall, 1 — past the right one, 0 — in the court. */
function wallSideOf(x: number): number {
  if (!isBesideCourt(x)) {
    return 0;
  }
  return x < 0 ? -1 : 1;
}

/** Each team's doorway, by team: the y range of their half of the side walls' opening, short of the walls' edges. */
const doorways = teams.map((team) => {
  const ends = [yFromNet(team, netMargin), yFromNet(team, sideOpening.halfWidth - wallMargin)];
  return { min: Math.min(...ends), max: Math.max(...ends) };
});

function isInDoorway(player: Player): boolean {
  const doorway = doorways[player.team];
  return player.y >= doorway.min && player.y <= doorway.max;
}

/**
 * Where to run first on the way to `target`: on the other side of a side wall, to the doorway,
 * lined up with it and then through it.
 */
export function waypointTo(player: Player, target: Position): Position {
  const playerSide = wallSideOf(player.x);
  const targetSide = wallSideOf(target.x);
  if (playerSide === targetSide) {
    return target;
  }
  const side = playerSide === 0 ? targetSide : playerSide;
  const wallX = side < 0 ? 0 : courtWidth;
  const towardTarget = Math.sign(target.x - wallX);
  const doorway = doorways[player.team];
  const passX = wallX + (isInDoorway(player) ? towardTarget : -towardTarget) * 2 * wallMargin;
  return { x: passX, y: (doorway.min + doorway.max) / 2 };
}

/**
 * Keeps the player on their half, in the court or beside it: from `previous` they pass a side
 * wall only through the doorway, and the net stops them dead. Returns how fast they ran into the
 * net, m/s: 0 if they didn't reach it.
 */
export function clampToHalf(player: Player, previous: Position): number {
  const wallX = previous.x < centerX ? 0 : courtWidth;
  const doorway = doorways[player.team];
  if (Math.abs(previous.x - wallX) < wallMargin) {
    // In the doorway: its edges hold the player.
    player.y = clamp(player.y, doorway.min, doorway.max);
  } else if (
    Math.abs(player.x - wallX) < wallMargin ||
    Math.sign(player.x - wallX) !== Math.sign(previous.x - wallX)
  ) {
    if (!isInDoorway(player)) {
      const awayFromWall = Math.sign(previous.x - wallX);
      player.x = wallX + awayFromWall * wallMargin;
      const wall = wallX === 0 ? CourtWall.Left : CourtWall.Right;
      stopAtWall(player, wall, -player.velocityX * awayFromWall);
    }
  }
  player.x = clamp(player.x, -besideCourtReach, courtWidth + besideCourtReach);
  const isPastNet = shortOfNet(player.team, player.y) !== player.y;
  const reachedY = player.y;
  if (player.team === Team.First) {
    player.y = clamp(player.y, netY + netMargin, courtLength - wallMargin);
  } else {
    player.y = clamp(player.y, wallMargin, netY - netMargin);
  }
  if (!isPastNet && player.y !== reachedY) {
    const wall = player.team === Team.First ? CourtWall.Near : CourtWall.Far;
    stopAtWall(player, wall, -player.velocityY * forwardOf(player.team));
  }
  const speedIntoNet = player.velocityY * forwardOf(player.team);
  if (!isPastNet || speedIntoNet <= 0) {
    return 0;
  }
  player.velocityY = 0;
  return speedIntoNet;
}

/** The wall stops the player running into it at `speed` m/s: the velocity into it is gone. */
function stopAtWall(player: Player, wall: CourtWall, speed: number): void {
  if (speed <= 0) {
    return;
  }
  if (isBackWall(wall)) {
    player.velocityY = 0;
  } else {
    player.velocityX = 0;
  }
  if (speed >= wallTouch.minSpeed) {
    touchWall(player, wall, speed);
  }
}

/** `y` moved back to the team's side of where the net stops a player. */
export function shortOfNet(team: Team, y: number): number {
  const limit = yFromNet(team, netMargin);
  return team === Team.First ? Math.max(y, limit) : Math.min(y, limit);
}

/** A player ran into a wall in a rally: they brace against it, the glass shakes. */
export function touchWall(player: Player, wall: CourtWall, speed: number): void {
  const pane = paneAt(wall, alongWall(wall, player));
  if (matchState.phase !== Phase.Rally || pane?.isBroken) {
    return;
  }
  player.wallTouchRemaining = wallTouch.time;
  player.wallTouched = wall;
  if (pane) {
    shakePane(pane, speed);
  }
  cueSound(pane ? SoundName.Wall : SoundName.Mesh);
}

/** A player ran into the net at `speed` m/s: it shakes (see `checkNetTouches` for the rules). */
export function touchNet(player: Player, speed: number): void {
  frameOutput.events.push({
    kind: GameEventKind.NetTouch,
    x: player.x,
    y: netY,
    z: netHeight,
    impactSpeed: speed,
    impactDirection: forwardOf(player.team),
    toucher: player,
  });
  cueSound(SoundName.Net);
}
