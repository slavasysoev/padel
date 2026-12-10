import { linearInterpolation } from './math.js';
import { hashRandom } from './random.js';

/**
 * Smooth noise 0..1: random values at whole coordinates, blended between. The same point always
 * gives the same value.
 */
export function valueNoise(x: number, y: number): number {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const across = smooth(x - column);
  const down = smooth(y - row);
  return linearInterpolation(
    linearInterpolation(hashRandom(column, row), hashRandom(column + 1, row), across),
    linearInterpolation(hashRandom(column, row + 1), hashRandom(column + 1, row + 1), across),
    down,
  );
}

function smooth(share: number): number {
  // The smoothstep polynomial 3s² - 2s³: flat at both ends.
  // eslint-disable-next-line @typescript-eslint/no-magic-numbers
  return share * share * (3 - 2 * share);
}
