// What the abilities put into the world besides particles: a shield's lattice of light, the ring
// of long arms' reach, afterimages of a dash or of a time slow's fast player, and the tint of a
// time slow.
import { shield } from '../../config/abilities.js';
import { courtWidth } from '../../config/court.js';
import { afterimage, colors, shieldCurtain } from '../../config/render.js';
import { drawingContext } from '../../gfx/canvas.js';
import { drawFloorRing, drawLine, drawRectangle, fillScreen } from '../../gfx/primitives.js';
import { frontPanel, projectToScreen } from '../../gfx/projection.js';
import { reachOf, timeScale } from '../../game/abilities/abilities.js';
import { teams, yFromBaseline } from '../../game/geometry.js';
import { matchState, rallyState } from '../../game/state.js';
import type { Player, Team } from '../../game/types.js';
import type { Point, Position3D } from '../../utils/geometry.js';
import { blinkFrame, clamp, fullTurn, modulo } from '../../utils/math.js';
import { bakeGlow } from '../court/lighting.js';
import { drawFloorGlow } from './glow.js';
import { drawFigureImage, silhouetteOf, type Figure } from '../players/figure.js';

/** Points along the reach ring and a shield's ripple. */
const ringPoints = 40;
const reachRingPalette = [colors.reachRing];

/** How bright the lattice is between its lines, on them and toward its ends; in so many steps. */
const latticeLight = { body: 0.1, line: 0.5, ends: 0.5, endsCurve: 4, levels: 6 };
// Cells one unit wide repeat down the lattice every this far: the geometry of a hexagon.
// eslint-disable-next-line @typescript-eslint/no-magic-numbers
const rowsHeight = Math.sqrt(3);
const scanAlpha = 0.6;
/** Pools of light along a shield's foot. */
const shieldPools = { count: 4, radius: 1.5, alpha: 0.12 };

const lattices = new Map<Team, HTMLCanvasElement>();
const ripples: { team: Team; x: number; z: number; time: number }[] = [];

type Afterimage = { figure: Figure; color: string; time: number };
const afterimages: Afterimage[] = [];
const lastAfterimageTime = new WeakMap<Player, number>();

/** Where across the court the team's shield stands. */
export function shieldY(team: Team): number {
  return yFromBaseline(team, shieldCurtain.fromBaseline);
}

/**
 * A lattice of light across the back of the team's half: it rises from the floor, a line scans up
 * it, rings run over it where it saves a ball, and it blinks as it runs out.
 */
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
  const { height, riseTime, scanSpeed, edgeWidth, edgeColor } = shieldCurtain;
  const risen = clamp((shield.time - remaining) / riseTime, 0, 1);
  const [topLeft, , bottomRight] = frontPanel(0, courtWidth, y, 0, height);
  const left = Math.round(topLeft[0]);
  const bottom = Math.round(bottomRight[1]);
  const lattice = latticeOf(team);
  const shown = Math.max(1, Math.round(lattice.height * risen));
  drawingContext.globalCompositeOperation = 'lighter';
  drawingContext.drawImage(
    lattice,
    0,
    lattice.height - shown,
    lattice.width,
    shown,
    left,
    bottom - shown,
    lattice.width,
    shown,
  );
  const corner = (x: number, z: number): Point => projectToScreen(x, y, z);
  const scan = (matchState.time * scanSpeed) % height;
  if (scan < height * risen) {
    drawingContext.globalAlpha = scanAlpha;
    drawLine(corner(0, scan), corner(courtWidth, scan), edgeColor);
    drawingContext.globalAlpha = 1;
  }
  drawLine(corner(0, height * risen), corner(courtWidth, height * risen), edgeColor, edgeWidth);
  drawLine(corner(0, 0), corner(courtWidth, 0), edgeColor);
  drawRipples(team);
  drawingContext.globalCompositeOperation = 'source-over';
}

/** The shield's cells, baked once for each side: the far one's curtain is smaller. */
function latticeOf(team: Team): HTMLCanvasElement {
  let lattice = lattices.get(team);
  if (!lattice) {
    const { height, color, alpha, cell } = shieldCurtain;
    const [topLeft, , bottomRight] = frontPanel(0, courtWidth, shieldY(team), 0, height);
    const width = Math.round(bottomRight[0] - topLeft[0]);
    const tall = Math.round(bottomRight[1] - topLeft[1]);
    lattice = bakeGlow(
      width,
      tall,
      (x, y) => {
        const line = hexShare(x / cell, y / cell) > 1 - 2 / cell ? latticeLight.line : 0;
        // Brighter toward its ends, as glass seen aslant.
        const aslant = Math.abs((2 * x) / width - 1) ** latticeLight.endsCurve * latticeLight.ends;
        return latticeLight.body + line + aslant;
      },
      color,
      alpha,
      latticeLight.levels,
    );
    lattices.set(team, lattice);
  }
  return lattice;
}

/** How far from the middle of its hexagonal cell the point is: 0..1 at the cell's edge. */
function hexShare(x: number, y: number): number {
  const first = [modulo(x, 1) - 1 / 2, modulo(y, rowsHeight) - rowsHeight / 2];
  const second = [
    modulo(x - 1 / 2, 1) - 1 / 2,
    modulo(y - rowsHeight / 2, rowsHeight) - rowsHeight / 2,
  ];
  const [offsetX, offsetY] =
    Math.hypot(first[0], first[1]) < Math.hypot(second[0], second[1]) ? first : second;
  const across = Math.abs(offsetX);
  return 2 * Math.max(across, across / 2 + (Math.abs(offsetY) * rowsHeight) / 2);
}

/** The shield rings where it saves the ball. */
export function rippleShield(at: Position3D): void {
  const team = teams.reduce((nearest, side) =>
    Math.abs(at.y - shieldY(side)) < Math.abs(at.y - shieldY(nearest)) ? side : nearest,
  );
  ripples.push({ team, x: at.x, z: at.z, time: matchState.time });
}

function drawRipples(team: Team): void {
  const { rippleTime, rippleRadius, edgeColor } = shieldCurtain;
  for (const ripple of ripples) {
    const progress = (matchState.time - ripple.time) / rippleTime;
    if (ripple.team !== team || progress < 0 || progress >= 1) {
      continue;
    }
    const [x, y] = projectToScreen(ripple.x, shieldY(team), ripple.z);
    const reach = rippleRadius * Math.sqrt(progress);
    drawingContext.globalAlpha = 1 - progress;
    for (let point = 0; point < ringPoints; point++) {
      const angle = (point / ringPoints) * fullTurn;
      drawRectangle(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 2, 2, edgeColor);
    }
    drawingContext.globalAlpha = 1;
  }
}

/** The shields' light on the floor; drawn above the light of the place. */
export function drawShieldLights(): void {
  for (const team of teams) {
    if (rallyState.shieldRemaining[team] <= 0) {
      continue;
    }
    for (let pool = 0; pool < shieldPools.count; pool++) {
      const x = (courtWidth * (pool + 1 / 2)) / shieldPools.count;
      const at = { x, y: shieldY(team) };
      drawFloorGlow(at, shieldPools.radius, shieldCurtain.color, shieldPools.alpha);
    }
  }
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
