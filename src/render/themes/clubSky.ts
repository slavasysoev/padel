// The club's sky stays put on screen; clouds drift and move a little with the camera. Each sky of
// the day is baked once; between two of them the next one fades in over the previous.
import { cameraPan } from '../../config/camera.js';
import { birds } from '../../config/club.js';
import {
  dayCycle,
  screenWidth,
  skies,
  starColors,
  starsDepth,
  type SkyName,
} from '../../config/render.js';
import {
  contextOf,
  createCanvas,
  drawFrameLayer,
  drawingContext,
  drawInto,
  keepFrameSize,
  renderFrameLayer,
} from '../../gfx/canvas.js';
import { seenThrough } from '../../gfx/dither.js';
import { onFrameResize } from '../../gfx/frame.js';
import { drawCross, drawFoliage, drawRectangle, type Blob } from '../../gfx/primitives.js';
import { blinkFrame, linearInterpolation } from '../../utils/math.js';
import { seededRandom } from '../../utils/random.js';
import { cyclePosition } from '../court/lighting.js';
import { drawSkyBands, forEachRepeat, forEachStarTile } from './skyBands.js';

const cloudsSeed = 11;
const starsSeed = 23;
/** Every this many stars is a bright one: a small cross instead of a dot. */
const brightStarEvery = 9;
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
  // Above the screen: in a tall window.
  { width: 120, height: 36, blobs: 6, x: 120, y: -62, speed: 2.5 },
  { width: 80, height: 24, blobs: 5, x: 470, y: -46, speed: 3 },
  { width: 160, height: 48, blobs: 8, x: 700, y: -104, speed: 2 },
  { width: 100, height: 30, blobs: 5, x: 330, y: -128, speed: 2 },
];
/** A cloud is repeated across the sky this far apart, pixels, however wide the frame is. */
const cloudSpan = 900;
/** Birds next to each other in a wedge are this much higher or lower, pixels. */
const birdRowStep = 4;

type Cloud = { blobs: Blob[]; width: number; height: number; x: number; y: number; speed: number };
/** A sky baked in its colors: the bands with the stars, and each cloud's sprite. */
type BakedSky = { layer: HTMLCanvasElement; clouds: HTMLCanvasElement[] };

/** The same cloud shapes in every sky; built on first request. */
let clouds: Cloud[] = [];
const bakedSkies = new Map<SkyName, BakedSky>();
onFrameResize(() => {
  bakedSkies.clear();
});
/** The sky of this frame, drawn behind the world. */
const skyCanvas = createCanvas(1, 1);
const skyContext = keepFrameSize(contextOf(skyCanvas));

function buildSkyLayer(bands: readonly string[], stars: number): HTMLCanvasElement {
  return renderFrameLayer(() => {
    drawSkyBands(bands);
    forEachStarTile(starsDepth, starsSeed, (left, top, random) => {
      for (let star = 0; star < stars; star++) {
        const x = Math.floor(left + random() * screenWidth);
        const y = Math.floor(top + random() * starsDepth);
        const color = starColors[star % starColors.length];
        drawRectangle(x, y, 1, 1, color);
        if (star % brightStarEvery === 0) {
          drawCross(x, y, color);
        }
      }
    });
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

/** The sky with its clouds, `alpha` 0..1 of their pixels seen. */
function drawBakedSky(baked: BakedSky, time: number, panX: number, alpha = 1): void {
  drawFrameLayer(seenThrough(baked.layer, alpha));
  clouds.forEach((cloud, index) => {
    const sprite = seenThrough(baked.clouds[index], alpha);
    const travelled = cloud.x + time * cloud.speed - panX * cameraPan.cloudParallax;
    forEachRepeat(travelled, sprite.width, cloudSpan, (x) => {
      drawingContext.drawImage(sprite, Math.round(x), cloud.y);
    });
  });
}

/** The birds are out in every sky but the night one. */
function daylightOf(sky: SkyName): number {
  return sky === 'night' ? 0 : 1;
}

/** Flocks flying left in a wedge, each bird flapping at its own moment. */
/** The birds, `alpha` 0..1 of their pixels seen. */
function drawBirds(elapsed: number, panX: number, alpha: number): void {
  const { flocks, span, spacing, flaps } = birds;
  const color = { color: birds.color, alpha };
  for (const { x, y, speed, count } of flocks) {
    const travelled = x - elapsed * speed - panX * cameraPan.cloudParallax;
    forEachRepeat(travelled, count * spacing, span, (leader) => {
      for (let index = 0; index < count; index++) {
        // Behind the leader, in turn on one side of it and on the other.
        const place = Math.ceil(index / 2);
        const birdX = leader + place * spacing + (index % 2);
        const birdY = y + (index % 2 === 0 ? place : -place) * birdRowStep;
        const wingY = blinkFrame(elapsed + index / spacing, flaps) === 0 ? -1 : 1;
        drawRectangle(birdX, birdY, 1, 1, color);
        for (const side of [-1, 1]) {
          drawRectangle(birdX + side, birdY, 1, 1, color);
          drawRectangle(birdX + side * 2, birdY + wingY, 1, 1, color);
        }
      }
    });
  }
}

/**
 * The sky of the time of day `elapsed` s into the match, with its drifting clouds; the next sky
 * of the day fades in over it. panX is the camera's horizontal pan, pixels.
 */
export function clubSkyImage(elapsed: number, panX: number): HTMLCanvasElement {
  const { from, to, fraction } = cyclePosition(dayCycle, elapsed);
  drawInto(skyContext, () => {
    drawBakedSky(bakedSky(from.sky), elapsed, panX);
    if (to.sky !== from.sky && fraction > 0) {
      drawBakedSky(bakedSky(to.sky), elapsed, panX, fraction);
    }
    const daylight = linearInterpolation(daylightOf(from.sky), daylightOf(to.sky), fraction);
    if (daylight > 0) {
      drawBirds(elapsed, panX, daylight);
    }
  });
  return skyCanvas;
}
