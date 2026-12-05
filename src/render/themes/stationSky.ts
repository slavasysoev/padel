// Open space behind the station: twinkling stars, shimmering nebulae drifting to and fro, and a
// ringed gas giant that turns, drifts, and is lit from a side that slowly moves round, its limb
// glowing; rocks drift across.
import { screenHeight, screenWidth } from '../../config/render.js';
import { asteroids, nebulae, planet, spaceStars, stationColors } from '../../config/station.js';
import {
  contextOf,
  createCanvas,
  drawingContext,
  drawInto,
  renderOffscreen,
} from '../../gfx/canvas.js';
import { drawCross, drawFoliage, drawRectangle, type Blob } from '../../gfx/primitives.js';
import { clamp, fullTurn } from '../../utils/math.js';
import { randomPick, seededRandom } from '../../utils/random.js';
import { bakeGlow, bayerThreshold, channelsOf } from '../lighting.js';
import { drawSkyBands } from './skyBands.js';

const starsSeed = 31;
const rocksSeed = 37;
/** Lumps of a rock sit this share of its radius from its center and are this share smaller. */
const lumpSpread = 0.7;
const lumpShrink = 0.55;
/** Room around a rock sprite for its shading, pixels. */
const rockPadding = 4;
/** Nebulae are baked this much wider than the screen on each side, so they can drift. */
const nebulaMargin = 40;
const nebulaHeight = 140;
/** Nebulae break up into wisps: waves across them multiply the brightness. */
const wisps = {
  base: 0.55,
  depth: 0.45,
  frequencyX: 0.09,
  frequencyY: 0.13,
  bend: 2,
  crossFrequencyX: 0.03,
  crossFrequencyY: 0.21,
  gain: 1.5,
};
const opaque = 255;
/** Bytes per pixel in image data: red, green, blue, alpha. */
const pixelBytes = 4;

type Star = { x: number; y: number; speed: number; phase: number; color: string; isBig: boolean };
/** A pixel of the planet's disc: where it is in the image and where on the sphere. */
type DiscPixel = {
  index: number;
  threshold: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  longitude: number;
};
/** A pixel of the ring: its color, and whether it passes in front of the planet. */
type RingPixel = { index: number; color: number[]; isFront: boolean };

const skyCanvas = createCanvas(screenWidth, screenHeight);
const skyContext = contextOf(skyCanvas);
let spaceLayer: HTMLCanvasElement | null = null;
let nebulaLayers: HTMLCanvasElement[] = [];
let stars: Star[] = [];
let rockSprites: HTMLCanvasElement[] = [];

const ringWidth = 2 * planet.ring.radiusX + 1;
const planetHeight = 2 * planet.radius + 1;
const planetCanvas = createCanvas(ringWidth, planetHeight);
const planetContext = contextOf(planetCanvas);
const planetImage = planetContext.createImageData(ringWidth, planetHeight);
const discPixels: DiscPixel[] = [];
const ringPixels: RingPixel[] = [];
/** Each band's color at each step of light: [band][step] → [red, green, blue]. */
let bandShades: number[][][] = [];
const rimColor = channelsOf(planet.rim.color);
/** The `planet.shadeFps` tick the planet's canvas was shaded at. */
let planetShadeTick = NaN;

/** The sky `elapsed` s into the match; panX is the camera's pan, pixels. */
export function stationSkyImage(elapsed: number, panX: number): HTMLCanvasElement {
  spaceLayer ??= renderOffscreen(() => {
    drawSkyBands(stationColors.space);
  });
  const space = spaceLayer;
  drawInto(skyContext, () => {
    drawingContext.drawImage(space, 0, 0);
    drawNebulae(elapsed, panX);
    drawStars(elapsed, panX);
    drawPlanet(elapsed, panX);
    drawAsteroids(elapsed, panX);
  });
  return skyCanvas;
}

function bakeNebula(cloud: (typeof nebulae.clouds)[number]): HTMLCanvasElement {
  return bakeGlow(
    screenWidth + 2 * nebulaMargin,
    nebulaHeight,
    (x, y) => {
      const deltaX = (x - nebulaMargin - cloud.x) / cloud.radiusX;
      const deltaY = (y - cloud.y) / cloud.radiusY;
      const body = 1 - deltaX * deltaX - deltaY * deltaY;
      if (body <= 0) {
        return 0;
      }
      const wave =
        Math.sin(x * wisps.frequencyX + Math.sin(y * wisps.frequencyY) * wisps.bend) *
        Math.sin(y * wisps.crossFrequencyY - x * wisps.crossFrequencyX);
      return body * (wisps.base + wisps.depth * wave) * wisps.gain;
    },
    cloud.color,
    cloud.alpha,
    nebulae.levels,
  );
}

function drawNebulae(elapsed: number, panX: number): void {
  if (nebulaLayers.length === 0) {
    nebulaLayers = nebulae.clouds.map(bakeNebula);
  }
  const drift = Math.sin((fullTurn * elapsed) / nebulae.driftPeriod) * nebulae.drift;
  const x = Math.round(drift - panX * nebulae.parallax - nebulaMargin);
  nebulaLayers.forEach((layer, index) => {
    const swing = (1 + Math.sin((fullTurn * elapsed) / nebulae.shimmerPeriod + index)) / 2;
    drawingContext.globalAlpha = 1 - nebulae.shimmer * swing;
    drawingContext.drawImage(layer, x, 0);
  });
  drawingContext.globalAlpha = 1;
}

function makeStars(): Star[] {
  const random = seededRandom(starsSeed);
  return Array.from({ length: spaceStars.count }, (_, index) => ({
    x: random() * screenWidth,
    y: Math.floor(random() * spaceStars.depth),
    speed: spaceStars.minSpeed + (spaceStars.maxSpeed - spaceStars.minSpeed) * random(),
    phase: random() * fullTurn,
    color: randomPick(stationColors.stars, random),
    isBig: index % spaceStars.bigEvery === 0,
  }));
}

function drawStars(elapsed: number, panX: number): void {
  if (stars.length === 0) {
    stars = makeStars();
  }
  const shift = panX * spaceStars.parallax;
  for (const star of stars) {
    const brightness = (1 + Math.sin(elapsed * star.speed + star.phase)) / 2;
    if (brightness < spaceStars.visible) {
      continue;
    }
    const x = Math.round((((star.x - shift) % screenWidth) + screenWidth) % screenWidth);
    drawingContext.globalAlpha = brightness;
    drawRectangle(x, star.y, 1, 1, star.color);
    if (star.isBig && brightness > spaceStars.bigBright) {
      drawCross(x, star.y, star.color);
    }
  }
  drawingContext.globalAlpha = 1;
}

/** Where each pixel of the disc and of the ring is; the bands' colors at each step of light. */
function preparePlanet(): void {
  const { radius, ring } = planet;
  const centerX = ring.radiusX;
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) {
      const normalX = x / radius;
      const normalY = y / radius;
      const squared = normalX * normalX + normalY * normalY;
      if (squared > 1) {
        continue;
      }
      const normalZ = Math.sqrt(1 - squared);
      discPixels.push({
        index: ((y + radius) * ringWidth + x + centerX) * pixelBytes,
        threshold: bayerThreshold(x + centerX, y + radius),
        normalX,
        normalY,
        normalZ,
        longitude: Math.atan2(normalX, normalZ),
      });
    }
  }
  const ringColors = ring.bands.map((band) => channelsOf(band.color));
  for (let y = -ring.radiusY; y <= ring.radiusY; y++) {
    for (let x = -ring.radiusX; x <= ring.radiusX; x++) {
      const distance = Math.hypot(x / ring.radiusX, y / ring.radiusY);
      if (distance > 1 || distance < ring.inner) {
        continue;
      }
      const band = Math.min(
        ringColors.length - 1,
        Math.floor(((distance - ring.inner) / (1 - ring.inner)) * ringColors.length),
      );
      if (bayerThreshold(x + centerX, y + radius) >= ring.bands[band].density) {
        continue;
      }
      ringPixels.push({
        index: ((y + radius) * ringWidth + x + centerX) * pixelBytes,
        color: ringColors[band],
        isFront: y > 0,
      });
    }
  }
  const night = channelsOf(planet.night);
  const { nightLight, lightSteps } = planet;
  bandShades = planet.bands.map((band) => {
    const lit = channelsOf(band);
    return Array.from({ length: lightSteps }, (_, step) => {
      const brightness = nightLight + ((1 - nightLight) * step) / (lightSteps - 1);
      return lit.map((channel, index) =>
        Math.round(night[index] + (channel - night[index]) * brightness),
      );
    });
  });
}

/** Shades the planet into its canvas for `elapsed` s into the match. */
function shadePlanet(elapsed: number): void {
  if (discPixels.length === 0) {
    preparePlanet();
  }
  const data = planetImage.data;
  data.fill(0);
  const setPixel = (index: number, color: number[]): void => {
    data.set(color, index);
    data[index + pixelBytes - 1] = opaque;
  };
  for (const pixel of ringPixels) {
    if (!pixel.isFront) {
      setPixel(pixel.index, pixel.color);
    }
  }

  const lightAngle = planet.lightAngle + (fullTurn * elapsed) / planet.lightPeriod;
  const lightLength = Math.hypot(1, planet.lightTilt);
  const lightX = Math.cos(lightAngle) / lightLength;
  const lightY = planet.lightTilt / lightLength;
  const lightZ = Math.sin(lightAngle) / lightLength;
  const rotation = (fullTurn * elapsed) / planet.rotationPeriod;
  const bandCount = planet.bands.length;
  const stepCount = planet.lightSteps;
  for (const pixel of discPixels) {
    const bandPosition =
      ((pixel.normalY + 1) / 2) * bandCount +
      planet.bandWave * Math.sin(planet.bandWaves * (pixel.longitude + rotation));
    const band = clamp(Math.floor(bandPosition), 0, bandCount - 1);
    const light = clamp(
      pixel.normalX * lightX + pixel.normalY * lightY + pixel.normalZ * lightZ,
      0,
      1,
    );
    if (pixel.normalZ < planet.rim.edge && light > planet.rim.minLight) {
      setPixel(pixel.index, rimColor);
      continue;
    }
    const step = Math.min(stepCount - 1, Math.floor(light * (stepCount - 1) + pixel.threshold));
    setPixel(pixel.index, bandShades[band][step]);
  }

  for (const pixel of ringPixels) {
    if (pixel.isFront) {
      setPixel(pixel.index, pixel.color);
    }
  }
  planetContext.putImageData(planetImage, 0, 0);
}

function drawPlanet(elapsed: number, panX: number): void {
  const shadeTick = Math.floor(elapsed * planet.shadeFps);
  if (shadeTick !== planetShadeTick) {
    planetShadeTick = shadeTick;
    shadePlanet(elapsed);
  }

  const orbit = (fullTurn * elapsed) / planet.drift.period;
  const centerX = planet.x + Math.sin(orbit) * planet.drift.x - panX * planet.parallax;
  const centerY = planet.y + Math.cos(orbit) * planet.drift.y;
  drawingContext.drawImage(
    planetCanvas,
    Math.round(centerX - planet.ring.radiusX),
    Math.round(centerY - planet.radius),
  );
}

/** A rock of a few lumps around its center, shaded like foliage. */
function bakeRock(radius: number, random: () => number): HTMLCanvasElement {
  const size = 2 * (radius + rockPadding);
  const center = size / 2;
  const blobs: Blob[] = [{ x: center, y: center, radius }];
  for (let lump = 0; lump < asteroids.lumps; lump++) {
    const angle = random() * fullTurn;
    blobs.push({
      x: Math.round(center + Math.cos(angle) * radius * lumpSpread),
      y: Math.round(center + Math.sin(angle) * radius * lumpSpread),
      radius: Math.max(1, Math.round(radius * lumpShrink)),
    });
  }
  const canvas = createCanvas(size, size);
  drawInto(contextOf(canvas), () => {
    drawFoliage(blobs, asteroids.palette);
  });
  return canvas;
}

function drawAsteroids(elapsed: number, panX: number): void {
  if (rockSprites.length === 0) {
    const random = seededRandom(rocksSeed);
    rockSprites = asteroids.rocks.map((rock) => bakeRock(rock.radius, random));
  }
  asteroids.rocks.forEach((rock, index) => {
    const sprite = rockSprites[index];
    const span = screenWidth + sprite.width;
    const travelled = rock.x + elapsed * rock.speed - panX * asteroids.parallax;
    const x = (((travelled % span) + span) % span) - sprite.width;
    drawingContext.drawImage(sprite, Math.round(x), rock.y);
  });
}
