import { botBehavior } from '../config/bots.js';
import { courtLength, courtWidth, netY, sideOpening } from '../config/court.js';
import { type Player, Team } from './types.js';

export const teams: readonly Team[] = [Team.First, Team.Second];

export function opponentOf(team: Team): Team {
  return team === Team.First ? Team.Second : Team.First;
}

/** Which team's half of the court the given y belongs to. */
export function courtHalfOf(y: number): Team {
  return y < netY ? Team.Second : Team.First;
}

/** "Toward the opponent" direction along y. */
export function forwardOf(team: Team): number {
  return team === Team.First ? -1 : 1;
}

/** Distance on the floor from the player to (x, y). */
export function distanceFrom(player: Player, x: number, y: number): number {
  return Math.hypot(x - player.x, y - player.y);
}

export function distanceToNet(y: number): number {
  return Math.abs(y - netY);
}

/** Beside the court, past a side wall. */
export function isBesideCourt(x: number): boolean {
  return x < 0 || x > courtWidth;
}

/** Within the opening of the side walls at the net, under the mesh above it. */
export function isInSideOpening(y: number, z: number): boolean {
  return distanceToNet(y) < sideOpening.halfWidth && z < sideOpening.height;
}

/** y at distance from the net on the team's half. */
export function yFromNet(team: Team, distance: number): number {
  return netY - forwardOf(team) * distance;
}

/** y at distance from the team's back line. */
export function yFromBaseline(team: Team, distance: number): number {
  return team === Team.First ? courtLength - distance : distance;
}

/** Whether the ball is flying back into the team's own glass, close enough to be played off it. */
export function isFlyingIntoOwnGlass(ball: { y: number; velocityY: number }, team: Team): boolean {
  return (
    ball.velocityY * forwardOf(team) < 0 &&
    Math.abs(ball.y - yFromBaseline(team, 0)) < botBehavior.contraparedWallDistance
  );
}

/** Hitting-arm (right) side on screen: bottom players stand with their backs to us, top players face us. */
export function handSignOf(player: Player): number {
  return player.team === Team.First ? 1 : -1;
}

/** A ball at x is on the side away from the racket arm: the player takes it on the backhand. */
export function isOnBackhandSide(player: Player, x: number): boolean {
  return (player.x - x) * handSignOf(player) > 0;
}

const mmPerMeter = 1000;

/** Speed on the floor, m/s, to the mm/s: a steady run must not waver by rounding errors. */
export function speedOf(player: Player): number {
  return Math.round(Math.hypot(player.velocityX, player.velocityY) * mmPerMeter) / mmPerMeter;
}
