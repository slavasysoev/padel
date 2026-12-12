// Open space behind the station: twinkling stars, shimmering nebulae drifting to and fro, and a
// ringed gas giant that turns, drifts, and is lit from a side that slowly moves round, its limb
// glowing; a small moon, rocks drifting across and a ship passing by.
import { cameraPan } from '../../config/camera.js';
import { screenWidth } from '../../config/render.js';
import {
  asteroids,
  moon,
  nebulae,
  planet,
  spaceStars,
  spaceship,
  stationColors,
} from '../../config/station.js';
import { stationDeck } from '../../config/stationModules.js';
import {
  contextOf,
  createCanvas,
  drawFrameLayer,
  drawingContext,
  drawInto,
  keepFrameSize,
  opaque,
  pixelBytes,
  renderFrameLayer,
} from '../../gfx/canvas.js';
import { frame, onFrameResize } from '../../gfx/frame.js';
import {
  drawCross,
  drawFoliage,
  drawRectangle,
  drawSprite,
  type Blob,
} from '../../gfx/primitives.js';
import { floorDepthAt, projectToScreen } from '../../gfx/projection.js';
import { channelsOf } from '../../utils/color.js';
import { blinkFrame, clamp, fullTurn } from '../../utils/math.js';
import { randomPick, seededRandom } from '../../utils/random.js';
import { bakeGlow, bayerThreshold } from '../../gfx/dither.js';
import { darkerBy } from '../../gfx/shade.js';
import { ditheredPick } from '../court/lighting.js';
import { drawSkyBands, forEachRepeat, forEachStarTile } from './skyBands.js';

const starsSeed = 31;
const rocksSeed = 37;
/** A nebula shimmers through this many fainter bakes of itself. */
const shimmerSteps = 4;
/** Lumps of a rock sit this share of its radius from its center and are this share smaller. */
const lumpSpread = 0.7;
const lumpShrink = 0.55;
/** Room around a rock sprite for its shading, pixels. */
const rockPadding = 4;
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

const skyCanvas = createCanvas(1, 1);
const skyContext = keepFrameSize(contextOf(skyCanvas));
let spaceLayer: HTMLCanvasElement | null = null;
/** Each cloud's bakes, from the full one to the faintest. */
let nebulaLayers: HTMLCanvasElement[][] = [];
let stars: Star[] = [];
let rockSprites: HTMLCanvasElement[] = [];
let moonSprite: HTMLCanvasElement | null = null;
onFrameResize(() => {
  spaceLayer = null;
  stars = [];
});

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
  spaceLayer ??= renderFrameLayer(() => {
    // The glow is behind the deck's far edge: below it space is as dark as above.
    drawSkyBands([...stationColors.space, ...[...stationColors.space].reverse()]);
  });
  const space = spaceLayer;
  drawInto(skyContext, () => {
    drawFrameLayer(space);
    drawNebulae(elapsed, panX);
    drawStars(elapsed, panX);
    drawMoon(panX);
    drawPlanet(elapsed, panX);
    drawSpaceship(elapsed, panX);
    drawAsteroids(elapsed, panX);
  });
  return skyCanvas;
}

type Nebula = (typeof nebulae.clouds)[number];

/** The cloud's brightness at the pixel of its canvas. */
function nebulaBrightnessAt(cloud: Nebula, column: number, row: number): number {
  const x = (cloud.x - cloud.radiusX + column) / cloud.wisps;
  const y = (cloud.y - cloud.radiusY + row) / cloud.wisps;
  const deltaX = column / cloud.radiusX - 1;
  const deltaY = row / cloud.radiusY - 1;
  const body = 1 - deltaX * deltaX - deltaY * deltaY;
  if (body <= 0) {
    return 0;
  }
  const wave =
    Math.sin(x * wisps.frequencyX + Math.sin(y * wisps.frequencyY) * wisps.bend) *
    Math.sin(y * wisps.crossFrequencyY - x * wisps.crossFrequencyX);
  return body * (wisps.base + wisps.depth * wave) * wisps.gain;
}

/** The cloud's brightness at each pixel of its canvas, row by row: worked out once. */
function nebulaBrightness(cloud: Nebula): Float32Array {
  const width = 2 * cloud.radiusX;
  return Float32Array.from({ length: width * 2 * cloud.radiusY }, (_, index) =>
    nebulaBrightnessAt(cloud, index % width, Math.floor(index / width)),
  );
}

/** The cloud seen `fade` 0..1 as much. */
function bakeNebula(cloud: Nebula, brightness: Float32Array, fade: number): HTMLCanvasElement {
  const width = 2 * cloud.radiusX;
  return bakeGlow(
    width,
    2 * cloud.radiusY,
    (column, row) => brightness[row * width + column],
    cloud.color,
    cloud.alpha * fade,
  );
}

function drawNebulae(elapsed: number, panX: number): void {
  if (nebulaLayers.length === 0) {
    nebulaLayers = nebulae.clouds.map((cloud) => {
      const brightness = nebulaBrightness(cloud);
      return Array.from({ length: shimmerSteps + 1 }, (_, step) =>
        bakeNebula(cloud, brightness, 1 - (nebulae.shimmer * step) / shimmerSteps),
      );
    });
  }
  const drift = Math.sin((fullTurn * elapsed) / nebulae.driftPeriod) * nebulae.drift;
  const shift = Math.round(drift - panX * nebulae.parallax);
  nebulaLayers.forEach((layers, index) => {
    const { x, y, radiusX, radiusY } = nebulae.clouds[index];
    const swing = (1 + Math.sin((fullTurn * elapsed) / nebulae.shimmerPeriod + index)) / 2;
    const layer = layers[Math.round(swing * shimmerSteps)];
    drawingContext.drawImage(layer, x - radiusX + shift, y - radiusY);
  });
}

function makeStars(): Star[] {
  const { count, depth, minSpeed, maxSpeed, bigEvery } = spaceStars;
  const made: Star[] = [];
  forEachStarTile(
    depth,
    starsSeed,
    (left, top, random) => {
      for (let index = 0; index < count; index++) {
        const star = {
          x: left + random() * screenWidth,
          y: Math.floor(top + random() * depth),
          speed: minSpeed + (maxSpeed - minSpeed) * random(),
          phase: random() * fullTurn,
          color: randomPick(stationColors.stars, random),
          isBig: index % bigEvery === 0,
        };
        if (isInFrame(star.x, star.y) && !isBehindDeck(star.x, star.y)) {
          made.push(star);
        }
      }
    },
    frame.bottom,
  );
  return made;
}

/** Whether this place of the sky may be seen: the camera moves the stars by less than its margin. */
function isInFrame(x: number, y: number): boolean {
  const { marginX } = cameraPan;
  return (
    x > frame.left - marginX && x < frame.right + marginX && y >= frame.top && y < frame.bottom
  );
}

/** Whether the deck always hides this place of the sky, however the camera moves. */
function isBehindDeck(x: number, y: number): boolean {
  const { left, right, far, near } = stationDeck;
  const [, farY] = projectToScreen(0, far, 0);
  const [, nearY] = projectToScreen(0, near, 0);
  const { marginX, marginY } = cameraPan;
  if (y < farY + marginY || y > nearY - marginY) {
    return false;
  }
  const depth = floorDepthAt(y - marginY);
  const [leftX] = projectToScreen(left, depth, 0);
  const [rightX] = projectToScreen(right, depth, 0);
  return x > leftX + marginX && x < rightX - marginX;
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
    const x = Math.round(star.x - shift);
    const seen = { color: star.color, alpha: brightness };
    drawRectangle(x, star.y, 1, 1, seen);
    if (star.isBig && brightness > spaceStars.bigBright) {
      drawCross(x, star.y, seen);
    }
  }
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
  const { night, lightSteps } = planet;
  // Unlit, the night's color; lit, the band's color down its ramp, a step for each step of light.
  bandShades = planet.bands.map((band) =>
    Array.from({ length: lightSteps }, (_, step) =>
      channelsOf(step === 0 ? night : darkerBy(band, lightSteps - 1 - step)),
    ),
  );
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
    const travelled = rock.x + elapsed * rock.speed - panX * asteroids.parallax;
    forEachRepeat(travelled, sprite.width, asteroids.span, (x) => {
      drawingContext.drawImage(sprite, Math.round(x), rock.y);
    });
  });
}

/** A ball of rock lit from the top left; each crater has its shaded side toward the light. */
function bakeMoon(): HTMLCanvasElement {
  const { radius, palette, craters, light } = moon;
  const canvas = createCanvas(2 * radius + 1, 2 * radius + 1);
  drawInto(contextOf(canvas), () => {
    for (let y = -radius; y <= radius; y++) {
      for (let x = -radius; x <= radius; x++) {
        const squared = (x * x + y * y) / (radius * radius);
        if (squared > 1) {
          continue;
        }
        let brightness =
          (x * light.x + y * light.y) / radius + Math.sqrt(1 - squared) * light.toward;
        for (const crater of craters) {
          const deltaX = (x - crater.x) / crater.radius;
          const deltaY = (y - crater.y) / crater.radius;
          if (deltaX * deltaX + deltaY * deltaY <= 1) {
            brightness += (deltaX + deltaY) * moon.craterDepth - moon.craterDepth / 2;
          }
        }
        const color = ditheredPick(palette, brightness, x + radius, y + radius);
        drawRectangle(x + radius, y + radius, 1, 1, color);
      }
    }
  });
  return canvas;
}

function drawMoon(panX: number): void {
  moonSprite ??= bakeMoon();
  const x = Math.round(moon.x - moon.radius - panX * moon.parallax);
  drawingContext.drawImage(moonSprite, x, moon.y - moon.radius);
}

/** A far ship flying right, the trail of its engine fading out behind it. */
function drawSpaceship(elapsed: number, panX: number): void {
  const { rows, palette, trail, y, speed, span } = spaceship;
  const travelled = spaceship.x + elapsed * speed - panX * spaceship.parallax;
  forEachRepeat(travelled, trail.length + rows[0].length, span, (left) => {
    const x = Math.round(left);
    for (let pixel = 0; pixel < trail.length; pixel++) {
      const alpha = ((pixel + 1) / trail.length) * trail.alpha;
      drawRectangle(x + pixel, y + trail.row, 1, 1, { color: trail.color, alpha });
    }
    drawSprite(rows, palette, x + trail.length, y);
    if (blinkFrame(elapsed, spaceship.blinkFps) === 0) {
      drawRectangle(x + trail.length, y, 1, 1, stationColors.beacon);
    }
  });
}
