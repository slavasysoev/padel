// A sky of color bands from the top of the screen, dithered into each other.
import { screenWidth } from '../../config/render.js';
import { frame } from '../../gfx/frame.js';
import { drawRectangle } from '../../gfx/primitives.js';
import { modulo } from '../../utils/math.js';
import { seededRandom } from '../../utils/random.js';

/** Height of a sky color band, pixels. */
const skyBandHeight = 12;
const ditherFine = 2;
const ditherCoarse = 4;
const ditherCoarseShift = 3;

/** The bands from the screen's top; the first and the last one fill up and down to the frame's edges. */
export function drawSkyBands(bands: readonly string[]): void {
  bands.forEach((color, band) => {
    const top = band * skyBandHeight;
    const from = band === 0 ? frame.top : top;
    const to = band === bands.length - 1 ? frame.bottom : top + skyBandHeight;
    drawRectangle(frame.left, from, frame.width, to - from, color);
    if (band === 0) {
      return;
    }
    for (let x = frame.left; x < frame.right; x++) {
      if ((x + band) % ditherFine === 0) {
        drawRectangle(x, top - 1, 1, 1, color);
      }
      if ((x + band * ditherCoarseShift) % ditherCoarse === 0) {
        drawRectangle(x, top - 2, 1, 1, color);
      }
    }
  });
}

/** Seeds of neighboring tiles of a scattered landscape or sky are this far apart. */
export const tileSeedSteps = { column: 101, row: 10007 };

/**
 * Calls `visit` for each tile of the sky down to `bottom`, as wide as the screen and `depth`
 * pixels high, with a generator of its own: a frame of another size shows more or less of the same
 * stars.
 */
export function forEachStarTile(
  depth: number,
  seed: number,
  visit: (left: number, top: number, random: () => number) => void,
  bottom = depth,
): void {
  const firstColumn = Math.floor(frame.left / screenWidth);
  // Rows are counted up from the one at the top of the screen.
  for (
    let row = 1 - Math.ceil(bottom / depth);
    row <= 0 || -row * depth + depth > frame.top;
    row++
  ) {
    for (let column = firstColumn; column * screenWidth < frame.right; column++) {
      const columnSeed = modulo(column, tileSeedSteps.row) * tileSeedSteps.column;
      visit(
        column * screenWidth,
        -row * depth,
        seededRandom(seed + modulo(row, tileSeedSteps.column) * tileSeedSteps.row + columnSeed),
      );
    }
  }
}

/**
 * Calls `visit` with each place of a thing `width` pixels wide that is at `x` and repeated every
 * `span` pixels across the sky: the places do not depend on how wide the frame is.
 */
export function forEachRepeat(
  x: number,
  width: number,
  span: number,
  visit: (left: number) => void,
): void {
  const first = frame.left - width;
  for (let left = first + modulo(x - first, span); left < frame.right; left += span) {
    visit(left);
  }
}
