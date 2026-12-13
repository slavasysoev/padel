// The net is a cloth: a grid of points, each pushed in depth (toward or away from the camera, shown
// as pixels down or up the screen). The posts hold its sides, the floor its bottom row, and the
// cord along its top is a stiffer string of its own, so a strike dents the top most and runs
// to the posts as a wave. It calms down on the game time.
import { courtWidth, netHeight } from '../../config/court.js';
import { effects } from '../../config/render.js';
import { GameEventKind, type GameEventOf } from '../../game/types.js';
import { clamp, fullTurn } from '../../utils/math.js';

const { columns, rows } = effects.net;
/** Distance between the points of a row, m. */
export const netSpacing = courtWidth / (columns - 1);
/** Distance between the rows, m. */
const rowSpacing = netHeight / (rows - 1);
const topRow = rows - 1;

/** Each point: how far it is pushed, pixels (below 0 — away from the camera); how fast, pixels/s. */
const shifts = new Float64Array(columns * rows);
const speeds = new Float64Array(columns * rows);
const accelerations = new Float64Array(columns * rows);
/** The slope of each row along the net, pixels/m: where the mesh is drawn toward the dent. */
const slopes = new Float64Array(columns * rows);
let isSwinging = false;
/** The cloth swings in steps this many times a second at least: longer ones would blow it up. */
const stepsPerSecond = 360;
/** The net is at rest once no point is off by more than this, pixels, nor moves faster, pixels/s. */
const rest = { shift: 0.3, speed: 8 };

function indexOf(column: number, row: number): number {
  return row * columns + column;
}

export function isNetMoving(): boolean {
  return isSwinging;
}

/** How far the point is pushed, pixels; below 0 — away from the camera. */
export function netShiftAt(column: number, row: number): number {
  return shifts[indexOf(column, row)];
}

/** The slope of the row at the point, pixels/m, to larger x above 0. */
export function netSlopeAt(column: number, row: number): number {
  return slopes[indexOf(column, row)];
}

/** How strongly a point is pulled level with its neighbors, 1/s², along and up the cloth, and along the cord. */
const tension = {
  alongCloth: (effects.net.waveSpeed / netSpacing) ** 2,
  upCloth: (effects.net.waveSpeed / rowSpacing) ** 2,
  alongCord: (effects.net.cordSpeed / netSpacing) ** 2,
};

/**
 * How much the point's neighbors pull it toward their `values`; the cord's row has only one row
 * of cloth under it, a half cell tall: it is pulled twice as hard by it.
 */
function pullOf(values: Float64Array, column: number, row: number): number {
  const index = indexOf(column, row);
  const value = values[index];
  const sideways = values[index - 1] + values[index + 1] - 2 * value;
  const below = values[index - columns] - value;
  if (row === topRow) {
    return tension.alongCord * sideways + 2 * tension.upCloth * below;
  }
  return (
    tension.alongCloth * sideways + tension.upCloth * (below + values[index + columns] - value)
  );
}

/** The bump of a strike `distance` m from it, 1 at the strike and 0 at `reach` m or more. */
function bump(distance: number, reach: number): number {
  return distance >= reach ? 0 : (1 + Math.cos((Math.PI * distance) / reach)) / 2;
}

/**
 * The strike pushes the cloth the way it was going, most at the strike. The cloth takes the energy
 * of the strike, ½·m·v², as its stretch: it goes in as far as v·√m, and a harder strike goes in
 * less and less further, as a net stiffens, so that the hardest are still told apart.
 */
export function strikeNet(
  event: GameEventOf<typeof GameEventKind.Net | typeof GameEventKind.NetTouch>,
): void {
  const { mass, maxKick, width, height } =
    event.kind === GameEventKind.NetTouch ? effects.net.body : effects.net.ball;
  const { gain } = effects.net;
  const stretch = gain * event.impactSpeed * Math.sqrt(mass);
  const kick = event.impactDirection * maxKick * Math.tanh(stretch / maxKick);
  for (let row = 1; row < rows; row++) {
    const reachZ = bump(Math.abs(row * rowSpacing - event.z), height);
    for (let column = 1; column < columns - 1; column++) {
      const reachX = bump(Math.abs(column * netSpacing - event.x), width);
      speeds[indexOf(column, row)] += kick * reachX * reachZ;
    }
  }
  isSwinging = true;
}

/**
 * Each point is pulled level with its neighbors (the wave along the cloth, along the cord at its
 * top) and back to rest (the spring of the net), and slows down, the faster the more it moves
 * against its neighbors, so that no ripple stays; the posts and the floor hold the edges.
 */
export function swingNet(step: number): void {
  const { frequency, decay, viscosity, maxPixels } = effects.net;
  const spring = (fullTurn * frequency) ** 2;
  const substeps = Math.ceil(step * stepsPerSecond);
  const time = step / substeps;
  for (let substep = 0; substep < substeps; substep++) {
    // All the pulls are taken before any point moves, so that the order of the points is no matter.
    for (let row = 1; row < rows; row++) {
      for (let column = 1; column < columns - 1; column++) {
        const index = indexOf(column, row);
        const pull = pullOf(shifts, column, row) + viscosity * pullOf(speeds, column, row);
        accelerations[index] = pull - spring * shifts[index] - 2 * decay * speeds[index];
      }
    }
    for (let row = 1; row < rows; row++) {
      for (let column = 1; column < columns - 1; column++) {
        const index = indexOf(column, row);
        speeds[index] += accelerations[index] * time;
        shifts[index] = clamp(shifts[index] + speeds[index] * time, -maxPixels, maxPixels);
      }
    }
  }
  isSwinging =
    shifts.some((shift) => Math.abs(shift) > rest.shift) ||
    speeds.some((speed) => Math.abs(speed) > rest.speed);
  if (!isSwinging) {
    shifts.fill(0);
    speeds.fill(0);
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const before = Math.max(0, column - 1);
      const after = Math.min(columns - 1, column + 1);
      slopes[indexOf(column, row)] =
        (shifts[indexOf(after, row)] - shifts[indexOf(before, row)]) /
        ((after - before) * netSpacing);
    }
  }
}
