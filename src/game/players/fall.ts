// A body on its way to the floor and on it: where it comes to rest, and which way it lies there
// without passing through the walls or the net.
import { courtLength, courtWidth, netY, sideOpening } from '../../config/court.js';
import { besideCourtReach, dive, fall, netMargin, wallMargin } from '../../config/players.js';
import type { Position, Segment } from '../../utils/geometry.js';
import { clamp, fullTurn } from '../../utils/math.js';
import { distanceToNet, forwardOf, isBesideCourt, yFromBaseline, yFromNet } from '../geometry.js';
import type { Player, Team } from '../types.js';

/**
 * The way the head points from the hips, a unit vector. `offWall` — there is no room to lie: the
 * player folds up against the wall, which is the other way.
 */
export type Lying = { way: Position; offWall: Position | null };

/** A lying body points one of this many ways, as the sprites do. */
const lyingWayCount = 16;
const lyingWays = Array.from({ length: lyingWayCount }, (_, index): Position => {
  const angle = (index * fullTurn) / lyingWayCount;
  return { x: Math.sin(angle), y: -Math.cos(angle) };
});

/** Flying in a dive, lying or getting up. */
export function isDown(player: Player): boolean {
  return player.diveRemaining > 0 || player.lieRemaining > 0;
}

/** The body slides on over the floor, slowing down. */
export function slide(player: Player, deltaTime: number): void {
  const speed = Math.hypot(player.velocityX, player.velocityY);
  const left = speed > 0 ? Math.max(0, 1 - (fall.friction * deltaTime) / speed) : 0;
  player.velocityX *= left;
  player.velocityY *= left;
}

/** Where the dive and the slide after it will end. */
function restSpotOf(player: Player): Position {
  const speed = Math.hypot(player.velocityX, player.velocityY);
  const slideSpeed = player.diveRemaining > 0 ? speed * fall.slideShare : speed;
  const slideTime = speed > 0 ? slideSpeed ** 2 / (2 * fall.friction * speed) : 0;
  const time = player.diveRemaining + slideTime;
  const ends = [yFromNet(player.team, netMargin), yFromBaseline(player.team, wallMargin)];
  const y = clamp(player.y + player.velocityY * time, Math.min(...ends), Math.max(...ends));
  let x = player.x + player.velocityX * time;
  if (distanceToNet(y) >= sideOpening.halfWidth - wallMargin && !isBesideCourt(player.x)) {
    x = clamp(x, wallMargin, courtWidth - wallMargin);
  }
  return { x: clamp(x, -besideCourtReach, courtWidth + besideCourtReach), y };
}

function bodyAt(spot: Position, way: Position, ahead: number): Segment {
  return {
    from: { x: spot.x - way.x * fall.behind, y: spot.y - way.y * fall.behind },
    to: { x: spot.x + way.x * ahead, y: spot.y + way.y * ahead },
  };
}

/** Whether a body lies clear of a side wall, or through its opening. */
function isClearOfSide({ from, to }: Segment, wallX: number): boolean {
  const isAside =
    Math.max(from.x, to.x) < wallX - fall.clearance ||
    Math.min(from.x, to.x) > wallX + fall.clearance;
  const isInOpening = [from, to].every(({ y }) => distanceToNet(y) < sideOpening.halfWidth);
  return isAside || isInOpening;
}

function isClearOfBack({ from, to }: Segment): boolean {
  return [from, to].every(({ y }) => y > fall.clearance && y < courtLength - fall.clearance);
}

function isClearOfNet({ from, to }: Segment, team: Team): boolean {
  return [from, to].every(({ y }) => (netY - y) * forwardOf(team) > fall.clearance);
}

/** Whether a body lying at `spot` with the head toward `way` passes through nothing. */
export function hasRoom(team: Team, spot: Position, way: Position): boolean {
  const lying = bodyAt(spot, way, fall.ahead);
  return (
    isClearOfSide(lying, 0) &&
    isClearOfSide(lying, courtWidth) &&
    isClearOfBack(lying) &&
    isClearOfNet(lying, team)
  );
}

/** Into the court off the wall a body fallen toward `way` runs into, the most head-on one; null — none. */
function offWallAt(spot: Position, way: Position): Position | null {
  const lying = bodyAt(spot, way, fall.ahead);
  const walls: Position[] = [];
  for (const wallX of [0, courtWidth]) {
    if (!isClearOfSide(lying, wallX)) {
      walls.push({ x: Math.sign(spot.x - wallX), y: 0 });
    }
  }
  if (!isClearOfBack(lying)) {
    walls.push({ x: 0, y: Math.sign(netY - spot.y) });
  }
  const into = (off: Position): number => -(off.x * way.x + off.y * way.y);
  walls.sort((first, second) => into(second) - into(first));
  return walls.find((off) => into(off) > 0) ?? null;
}

/**
 * How the falling body comes to lie: the way it fell, or turned from it as little as makes room.
 * Having to turn too far at a wall, it ends up sitting against it.
 */
export function lyingOf(player: Player): Lying {
  const fallen = { x: player.fallDirectionX, y: player.fallDirectionY };
  const spot = restSpotOf(player);
  const along = (way: Position): number => way.x * fallen.x + way.y * fallen.y;
  const way = lyingWays
    .filter((candidate) => hasRoom(player.team, spot, candidate))
    .reduce<Position | null>(
      (best, candidate) => (best && along(best) >= along(candidate) ? best : candidate),
      null,
    );
  const isTurnedFar = !way || along(way) < fall.minAlong;
  return { way: way ?? fallen, offWall: isTurnedFar ? offWallAt(spot, fallen) : null };
}

/** The floor the body takes up, from the feet to the head; one sitting or upright is a spot. */
export function bodyOf(player: Player): Segment {
  const { x, y } = player;
  if (player.diveRemaining > 0) {
    const way = { x: player.fallDirectionX, y: player.fallDirectionY };
    return { from: { x, y }, to: bodyAt(player, way, fall.head).to };
  }
  if (player.lieRemaining > 0) {
    const { way, offWall } = lyingOf(player);
    if (!offWall) {
      return bodyAt(player, way, fall.head);
    }
  }
  return { from: { x, y }, to: { x, y } };
}

/** The dive ends on the floor: the body slides on and lies. */
export function land(player: Player): void {
  player.velocityX *= fall.slideShare;
  player.velocityY *= fall.slideShare;
  player.lieRemaining = dive.lieTime;
  player.lieElapsed = 0;
  player.isKnockedDown = false;
  player.isOnPartner = false;
}
