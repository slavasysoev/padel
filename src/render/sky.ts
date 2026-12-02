// The sky stays put on screen; clouds drift and move a little with the camera.
import { cameraPan } from '../config/camera.js';
import { colors, screenHeight, screenWidth } from '../config/render.js';
import {
  contextOf,
  createCanvas,
  drawingContext,
  drawInto,
  renderOffscreen,
} from '../gfx/canvas.js';
import { drawFoliage, drawRectangle, type Blob } from '../gfx/primitives.js';
import { seededRandom } from '../utils/random.js';

/** Height of a sky color band, pixels; bands are dithered into each other. */
const skyBandHeight = 12;
const ditherFine = 2;
const ditherCoarse = 4;
const ditherCoarseShift = 3;

const cloudsSeed = 11;
const cloudPadding = 8;
/** Gap between the outer blobs and the cloud's edges, pixels. */
const cloudInset = 2;
const cloudMinRadius = 6;
const cloudRadiusJitter = 0.3;
const cloudBlobSink = 0.9;
/** Cloud: size (pixels), number of blobs, start position and drift speed (pixels/s). */
const cloudShapes = [
  { width: 150, height: 46, blobs: 7, x: 60, y: -2, speed: 3 },
  { width: 110, height: 34, blobs: 6, x: 330, y: 14, speed: 4 },
  { width: 90, height: 28, blobs: 5, x: 520, y: 34, speed: 5 },
  { width: 70, height: 22, blobs: 4, x: 200, y: 44, speed: 6 },
  { width: 130, height: 40, blobs: 6, x: 760, y: 4, speed: 3 },
];

let skyLayer: HTMLCanvasElement | null = null;
let clouds: { sprite: HTMLCanvasElement; x: number; y: number; speed: number }[] = [];

function buildSky(): HTMLCanvasElement {
  return renderOffscreen(() => {
    colors.sky.forEach((color, band) => {
      const top = band * skyBandHeight;
      const isLast = band === colors.sky.length - 1;
      drawRectangle(0, top, screenWidth, isLast ? screenHeight - top : skyBandHeight, color);
      if (band === 0) {
        return;
      }
      for (let x = 0; x < screenWidth; x++) {
        if ((x + band) % ditherFine === 0) {
          drawRectangle(x, top - 1, 1, 1, color);
        }
        if ((x + band * ditherCoarseShift) % ditherCoarse === 0) {
          drawRectangle(x, top - 2, 1, 1, color);
        }
      }
    });
  });
}

/** A row of blobs, biggest in the middle, sitting on a flat bottom. */
function buildCloud(
  width: number,
  height: number,
  blobCount: number,
  random: () => number,
): HTMLCanvasElement {
  const canvas = createCanvas(width + cloudPadding, height + cloudPadding);
  const blobs: Blob[] = [];
  for (let index = 0; index < blobCount; index++) {
    const along = index / (blobCount - 1);
    const jitter = 1 - cloudRadiusJitter * random();
    const radius = Math.round(
      cloudMinRadius + (height / 2 - cloudMinRadius) * Math.sin(Math.PI * along) * jitter,
    );
    blobs.push({
      x: Math.round(radius + cloudInset + along * (width - 2 * (radius + cloudInset))),
      y: Math.round(height - radius * cloudBlobSink - cloudInset),
      radius,
    });
  }
  drawInto(contextOf(canvas), () => {
    drawFoliage(blobs, colors.cloud);
  });
  return canvas;
}

function ensureBuilt(): HTMLCanvasElement {
  if (!skyLayer) {
    skyLayer = buildSky();
    const random = seededRandom(cloudsSeed);
    clouds = cloudShapes.map((shape) => ({
      sprite: buildCloud(shape.width, shape.height, shape.blobs, random),
      x: shape.x,
      y: shape.y,
      speed: shape.speed,
    }));
  }
  return skyLayer;
}

/** Sky and drifting clouds; panX is the camera's horizontal pan, pixels. */
export function drawSky(time: number, panX: number): void {
  drawingContext.drawImage(ensureBuilt(), 0, 0);
  for (const cloud of clouds) {
    const span = screenWidth + cloud.sprite.width;
    const travelled = cloud.x + time * cloud.speed - panX * cameraPan.cloudParallax;
    const x = (((travelled % span) + span) % span) - cloud.sprite.width;
    drawingContext.drawImage(cloud.sprite, Math.round(x), cloud.y);
  }
}
