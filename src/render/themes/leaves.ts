// The detailed venue's leaves: each lump is lit from the top left as a ball broken up into little
// clusters, ragged at the edge, with a dark rim underneath and a lit one on top.
import { leaves } from '../../config/materials.js';
import { paintPixels } from '../../gfx/paint.js';
import type { Blob } from '../../gfx/primitives.js';
import { mixChannels } from '../../utils/color.js';
import { linearInterpolation } from '../../utils/math.js';
import { valueNoise } from '../../utils/noise.js';
import { hashRandom } from '../../utils/random.js';
import { rampOf, toneAt } from '../materials.js';

/** Where the light comes from: left, up and toward the viewer. */
const lightFrom = { x: -0.55, y: -0.65, z: 0.52 };

/** `haze` is the color of the air and how much of it is between, 0..1: for what stands far. */
export function drawLeaves(
  blobs: readonly Blob[],
  color: string,
  haze?: { color: string; share: number },
): void {
  if (blobs.length === 0) {
    return;
  }
  const reach = (blob: Blob): number => blob.radius * (1 + leaves.ragged / 2);
  const left = Math.floor(Math.min(...blobs.map((blob) => blob.x - reach(blob))));
  const top = Math.floor(Math.min(...blobs.map((blob) => blob.y - reach(blob))));
  const width = Math.ceil(Math.max(...blobs.map((blob) => blob.x + reach(blob)))) - left;
  const height = Math.ceil(Math.max(...blobs.map((blob) => blob.y + reach(blob)))) - top;
  /** How lit each pixel is, 0..1; NaN — no leaf there. Later lumps cover earlier ones. */
  const lit = new Float32Array(width * height).fill(NaN);
  blobs.forEach((blob, index) => {
    for (let row = Math.floor(blob.y - reach(blob) - top); row < height; row++) {
      const offsetY = (top + row + 1 / 2 - blob.y) / blob.radius;
      if (offsetY > 1 + leaves.ragged / 2) {
        break;
      }
      for (let column = 0; column < width; column++) {
        const offsetX = (left + column + 1 / 2 - blob.x) / blob.radius;
        const edge =
          1 +
          (valueNoise(Math.atan2(offsetY, offsetX) * leaves.teeth, index) - 1 / 2) * leaves.ragged;
        if (offsetX * offsetX + offsetY * offsetY <= edge * edge) {
          const shaded = 1 - leaves.shade * (row / height);
          lit[row * width + column] =
            lightOn(offsetX, offsetY, left + column, top + row, index) * shaded;
        }
      }
    }
  });

  const ramp = rampOf(color);
  const tones = haze ? ramp.map((tone) => mixChannels(tone, haze.color, haze.share)) : ramp;
  const isLeaf = (column: number, row: number): boolean =>
    column >= 0 &&
    column < width &&
    row >= 0 &&
    row < height &&
    !Number.isNaN(lit[row * width + column]);
  paintPixels({ left, top, width, height }, (x, y) => {
    const column = x - left;
    const row = y - top;
    if (!isLeaf(column, row)) {
      return null;
    }
    let shift = (lit[row * width + column] - 1 / 2) * (tones.length - 1);
    if (!isLeaf(column + 1, row) || !isLeaf(column, row + 1)) {
      shift = -tones.length;
    } else if (!isLeaf(column - 1, row) || !isLeaf(column, row - 1)) {
      shift += leaves.rim;
    }
    return toneAt(tones, shift, x, y);
  });
}

/** 0..1 for the point of a lump, offsets in radii; the cluster at the pixel tilts the surface. */
function lightOn(offsetX: number, offsetY: number, x: number, y: number, index: number): number {
  const column = Math.floor((x + index * leaves.cluster) / leaves.cluster);
  const row = Math.floor((y + index) / leaves.cluster);
  const normalX = offsetX + (hashRandom(column, row) - 1 / 2) * leaves.tilt;
  const normalY = offsetY + (hashRandom(row, column) - 1 / 2) * leaves.tilt;
  const normalZ = Math.sqrt(Math.max(0, 1 - normalX * normalX - normalY * normalY));
  const facing = Math.max(0, normalX * lightFrom.x + normalY * lightFrom.y + normalZ * lightFrom.z);
  return linearInterpolation(leaves.darkest, 1, facing);
}
