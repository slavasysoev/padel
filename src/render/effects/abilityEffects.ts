// What the abilities put into the world besides particles: a shield's curtain of light, the ring
// of long arms' reach, afterimages of a dash or of a time slow's fast player, and the tint of a
// time slow.
import { courtWidth } from '../../config/court.js';
import { afterimage, colors, shieldCurtain } from '../../config/render.js';
import { drawingContext } from '../../gfx/canvas.js';
import { drawFloorRing, drawLine, fillPolygon, fillScreen } from '../../gfx/primitives.js';
import { projectToScreen } from '../../gfx/projection.js';
import { reachOf, timeScale } from '../../game/abilities/abilities.js';
import { yFromBaseline } from '../../game/geometry.js';
import { matchState, rallyState } from '../../game/state.js';
import type { Player, Team } from '../../game/types.js';
import type { Point } from '../../utils/geometry.js';
import { blinkFrame } from '../../utils/math.js';
import { drawFigureImage, silhouetteOf, type Figure } from '../players/figure.js';

/** Points along the reach ring. */
const ringPoints = 40;
const reachRingPalette = [colors.reachRing];

type Afterimage = { figure: Figure; color: string; time: number };
const afterimages: Afterimage[] = [];
const lastAfterimageTime = new WeakMap<Player, number>();

/** Where across the court the team's shield stands. */
export function shieldY(team: Team): number {
  return yFromBaseline(team, shieldCurtain.fromBaseline);
}

/** A wall of light across the back of the team's half, stripes rising up it; it blinks as it runs out. */
export function drawShield(team: Team): void {
  const remaining = rallyState.shieldRemaining[team];
  if (
    remaining <= 0 ||
    (remaining < shieldCurtain.blinkFrom &&
      blinkFrame(matchState.time, shieldCurtain.blinkFps) === 1)
  ) {
    return;
  }
  const y = shieldY(team);
  const { height, stripeStep, stripeSpeed } = shieldCurtain;
  const corner = (x: number, z: number): Point => projectToScreen(x, y, z);
  fillPolygon(
    [corner(0, 0), corner(courtWidth, 0), corner(courtWidth, height), corner(0, height)],
    colors.shieldCurtain,
  );
  const rise = (matchState.time * stripeSpeed) % stripeStep;
  for (let z = rise; z < height; z += stripeStep) {
    drawLine(corner(0, z), corner(courtWidth, z), colors.shieldStripe);
  }
  drawLine(
    corner(0, height),
    corner(courtWidth, height),
    colors.shieldEdge,
    shieldCurtain.edgeWidth,
  );
}

/** A dotted ring on the floor around a player with long arms, as far as they reach. */
export function drawReachRings(): void {
  for (const player of matchState.players) {
    if (player.longArmsRemaining > 0) {
      drawFloorRing(player.x, player.y, reachOf(player), ringPoints, reachRingPalette);
    }
  }
}

/** Snapshots of a dashing player's body, and of one moving fast: with a second wind, in their time slow. */
export function recordAfterimages(figures: readonly Figure[]): void {
  const now = matchState.time;
  matchState.players.forEach((player, index) => {
    const color = afterimageColorOf(player);
    const last = lastAfterimageTime.get(player) ?? -Infinity;
    if (color && now - last >= afterimage.interval) {
      afterimages.push({ figure: figures[index], color, time: now });
      lastAfterimageTime.set(player, now);
    }
  });
  while (afterimages.length > 0 && now - afterimages[0].time > afterimage.lifetime) {
    afterimages.shift();
  }
}

function afterimageColorOf(player: Player): string | null {
  if (player.dashRemaining > 0) {
    return colors.dashAfterimage;
  }
  if (player.secondWindRemaining > 0 && player.isMoving) {
    return colors.secondWindAfterimage;
  }
  const isFastInTimeSlow =
    rallyState.timeSlowCaster === player && timeScale() < 1 && player.isMoving;
  return isFastInTimeSlow ? colors.timeSlowAfterimage : null;
}

/** The afterimages fade out behind the players. */
export function drawAfterimages(): void {
  for (const snapshot of afterimages) {
    const age = (matchState.time - snapshot.time) / afterimage.lifetime;
    drawingContext.save();
    drawingContext.translate(snapshot.figure.footX, snapshot.figure.footY);
    drawingContext.globalAlpha = afterimage.alpha * Math.max(0, 1 - age);
    drawFigureImage(snapshot.figure, silhouetteOf(snapshot.figure.sprite, snapshot.color));
    drawingContext.restore();
  }
}

/** In a time slow the whole screen is tinted. */
export function drawTimeSlowTint(): void {
  if (timeScale() < 1) {
    fillScreen(colors.timeSlowTint);
  }
}
