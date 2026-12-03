// The sky stays put on screen; clouds drift and move a little with the camera. Each sky of the
// day is baked once; between two of them the next one fades in over the previous.
import { cameraPan } from '../config/camera.js';
import {
  screenHeight,
  screenWidth,
  skies,
  starColors,
  starsDepth,
  type SkyName,
} from '../config/render.js';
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
const starsSeed = 23;
/** Every this many stars is a bright one: a small cross instead of a dot. */
const brightStarEvery = 9;
/** A bright star's cross: arms of 1 pixel around the center. */
const starCrossSize = 3;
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

type Cloud = { blobs: Blob[]; width: number; height: number; x: number; y: number; speed: number };
/** A sky baked in its colors: the bands with the stars, and each cloud's sprite. */
type BakedSky = { layer: HTMLCanvasElement; clouds: HTMLCanvasElement[] };

/** The same cloud shapes in every sky; built on first request. */
let clouds: Cloud[] = [];
const bakedSkies = new Map<SkyName, BakedSky>();
/** The sky of this frame, drawn behind the world. */
const skyCanvas = createCanvas(screenWidth, screenHeight);
const skyContext = contextOf(skyCanvas);

function buildSkyLayer(bands: readonly string[], stars: number): HTMLCanvasElement {
  return renderOffscreen(() => {
    bands.forEach((color, band) => {
      const top = band * skyBandHeight;
      const isLast = band === bands.length - 1;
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
    const random = seededRandom(starsSeed);
    for (let star = 0; star < stars; star++) {
      const x = Math.floor(random() * screenWidth);
      const y = Math.floor(random() * starsDepth);
      const color = starColors[star % starColors.length];
      drawRectangle(x, y, 1, 1, color);
      if (star % brightStarEvery === 0) {
        drawRectangle(x - 1, y, starCrossSize, 1, color);
        drawRectangle(x, y - 1, 1, starCrossSize, color);
      }
    }
  });
}

/** A row of blobs, biggest in the middle, sitting on a flat bottom. */
function buildCloudShape(shape: (typeof cloudShapes)[number], random: () => number): Cloud {
  const { width, height } = shape;
  const blobs: Blob[] = [];
  for (let index = 0; index < shape.blobs; index++) {
    const along = index / (shape.blobs - 1);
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
  return { blobs, width, height, x: shape.x, y: shape.y, speed: shape.speed };
}

function buildCloudSprite(cloud: Cloud, palette: readonly string[]): HTMLCanvasElement {
  const canvas = createCanvas(cloud.width + cloudPadding, cloud.height + cloudPadding);
  drawInto(contextOf(canvas), () => {
    drawFoliage(cloud.blobs, palette);
  });
  return canvas;
}

function bakedSky(name: SkyName): BakedSky {
  if (clouds.length === 0) {
    const random = seededRandom(cloudsSeed);
    clouds = cloudShapes.map((shape) => buildCloudShape(shape, random));
  }
  let baked = bakedSkies.get(name);
  if (!baked) {
    const sky = skies[name];
    baked = {
      layer: buildSkyLayer(sky.bands, sky.stars),
      clouds: clouds.map((cloud) => buildCloudSprite(cloud, sky.clouds)),
    };
    bakedSkies.set(name, baked);
  }
  return baked;
}

function drawBakedSky(baked: BakedSky, time: number, panX: number): void {
  drawingContext.drawImage(baked.layer, 0, 0);
  clouds.forEach((cloud, index) => {
    const sprite = baked.clouds[index];
    const span = screenWidth + sprite.width;
    const travelled = cloud.x + time * cloud.speed - panX * cameraPan.cloudParallax;
    const x = (((travelled % span) + span) % span) - sprite.width;
    drawingContext.drawImage(sprite, Math.round(x), cloud.y);
  });
}

/**
 * The sky with its drifting clouds, `to` faded in over `from` by `fraction`;
 * panX is the camera's horizontal pan, pixels.
 */
export function skyImage(
  from: SkyName,
  to: SkyName,
  fraction: number,
  time: number,
  panX: number,
): HTMLCanvasElement {
  drawInto(skyContext, () => {
    drawBakedSky(bakedSky(from), time, panX);
    if (to !== from && fraction > 0) {
      drawingContext.globalAlpha = fraction;
      drawBakedSky(bakedSky(to), time, panX);
      drawingContext.globalAlpha = 1;
    }
  });
  return skyCanvas;
}
