// The evening sky over the rooftop: color bands, the sun going down behind the skyline, cloud
// streaks lit from below, and the skyline, its windows lighting up one by one as dusk falls.
// Each sky of the evening is baked once; between two of them the next one fades in.
import {
  citySkies,
  cityClouds,
  cityLight,
  citySun,
  skyline,
  type CitySkyName,
} from '../../config/city.js';
import { screenHeight, screenWidth } from '../../config/render.js';
import {
  contextOf,
  createCanvas,
  drawingContext,
  drawInto,
  renderOffscreen,
} from '../../gfx/canvas.js';
import { drawRectangle, fillCircle, fillEllipse } from '../../gfx/primitives.js';
import { linearInterpolation } from '../../utils/math.js';
import { randomPick, seededRandom } from '../../utils/random.js';
import { bakeGlow, cyclePosition } from '../lighting.js';
import { drawSkyBands } from './skyBands.js';

const skylineSeed = 53;
/** A crown is this many pixels tall; a setback narrows the spire by this much on each side. */
const crownHeight = 3;
const setbackInset = 2;
const beaconWidth = 3;

type Block = { x: number; top: number; width: number };
/** A sky baked in its colors: the bands, sun and clouds; the skyline, wider than the screen. */
type BakedSky = { layer: HTMLCanvasElement; skyline: HTMLCanvasElement };

const skylineWidth = screenWidth + 2 * skyline.margin;
const skyCanvas = createCanvas(screenWidth, screenHeight);
const skyContext = contextOf(skyCanvas);
const bakedSkies = new Map<CitySkyName, BakedSky>();
let farBlocks: Block[] = [];
let nearBlocks: Block[] = [];
/** The windows in groups by the moment they light up, each group baked on its own layer. */
const windowLayers: HTMLCanvasElement[] = [];
let sunGlow: HTMLCanvasElement | null = null;

/** The sky of the evening `elapsed` s into the match; panX is the camera's pan, pixels. */
export function citySkyImage(elapsed: number, panX: number): HTMLCanvasElement {
  const { from, to, fraction } = cyclePosition(cityLight, elapsed);
  const skylineX = Math.round(-skyline.margin - panX * skyline.parallax);
  drawInto(skyContext, () => {
    drawBakedSky(bakedSky(from.sky), skylineX);
    if (to.sky !== from.sky && fraction > 0) {
      drawingContext.globalAlpha = fraction;
      drawBakedSky(bakedSky(to.sky), skylineX);
      drawingContext.globalAlpha = 1;
    }
    drawWindows(linearInterpolation(from.windows, to.windows, fraction), skylineX);
    drawBeacon(elapsed, skylineX);
  });
  return skyCanvas;
}

function drawBakedSky(baked: BakedSky, skylineX: number): void {
  drawingContext.drawImage(baked.layer, 0, 0);
  drawingContext.drawImage(baked.skyline, skylineX, 0);
}

function bakedSky(name: CitySkyName): BakedSky {
  if (nearBlocks.length === 0) {
    buildSkyline();
  }
  let baked = bakedSkies.get(name);
  if (!baked) {
    const sky = citySkies[name];
    baked = {
      layer: renderOffscreen(() => {
        drawSkyBands(sky.bands);
        drawSun(sky.sunY);
        drawClouds(sky.clouds);
      }),
      skyline: createCanvas(skylineWidth, screenHeight),
    };
    drawInto(contextOf(baked.skyline), () => {
      drawBlocks(farBlocks, sky.farBuildings);
      drawBlocks(nearBlocks, sky.nearBuildings);
      drawSpire(sky.nearBuildings);
    });
    bakedSkies.set(name, baked);
  }
  return baked;
}

function drawSun(centerY: number): void {
  const { glowRadius } = citySun;
  sunGlow ??= bakeGlow(
    2 * glowRadius + 1,
    2 * glowRadius + 1,
    (x, y) => 1 - Math.hypot(x - glowRadius, y - glowRadius) / glowRadius,
    citySun.glow,
    citySun.glowAlpha,
    citySun.glowLevels,
  );
  drawingContext.drawImage(sunGlow, citySun.x - glowRadius, centerY - glowRadius);
  fillCircle(citySun.x, centerY, citySun.radius, citySun.color);
}

/** Thin streaks: the lit underside shows a pixel below the body. */
function drawClouds([body, lit]: readonly string[]): void {
  for (const cloud of cityClouds) {
    fillEllipse(cloud.x, cloud.y + 1, cloud.radiusX, cloud.radiusY, lit);
    fillEllipse(cloud.x - 2, cloud.y - 1, cloud.radiusX - 2, cloud.radiusY, body);
  }
}

/** Towers in rows across the wide skyline, and the near towers' windows. */
function buildSkyline(): void {
  const random = seededRandom(skylineSeed);
  const between = (min: number, max: number): number => Math.round(min + (max - min) * random());
  const row = (shape: typeof skyline.far): Block[] => {
    const blocks: Block[] = [];
    for (let x = 0; x < skylineWidth;) {
      const width = between(shape.minWidth, shape.maxWidth);
      blocks.push({ x, top: between(shape.minTop, shape.maxTop), width });
      x += width;
    }
    return blocks;
  };
  farBlocks = row(skyline.far);
  nearBlocks = row(skyline.near);
  const contexts = Array.from({ length: skyline.windowGroups }, () => {
    const layer = createCanvas(skylineWidth, screenHeight);
    windowLayers.push(layer);
    return contextOf(layer);
  });
  const { windowStep } = skyline;
  for (const block of nearBlocks) {
    for (let y = block.top + windowStep; y < screenHeight; y += windowStep) {
      for (let x = block.x + 2; x < block.x + block.width - 1; x += windowStep) {
        if (random() < skyline.windowChance) {
          const context = randomPick(contexts, random);
          context.fillStyle = randomPick(skyline.windowColors, random);
          context.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  // The spire's crown lights up first.
  const { spire } = skyline;
  const crownWidth = spire.width - 2 * setbackInset * (spire.setbacks - 1);
  contexts[0].fillStyle = spire.crown;
  contexts[0].fillRect(spire.x - Math.floor(crownWidth / 2), spire.top, crownWidth, crownHeight);
}

function drawBlocks(blocks: readonly Block[], color: string): void {
  for (const block of blocks) {
    drawRectangle(block.x, block.top, block.width, screenHeight - block.top, color);
  }
}

/** The tall tower in setbacks, narrowing toward its top, a mast above. */
function drawSpire(color: string): void {
  const { spire } = skyline;
  for (let setback = 0; setback < spire.setbacks; setback++) {
    const width = spire.width - 2 * setbackInset * setback;
    const top = spire.top + (spire.setbacks - 1 - setback) * spire.setbackStep;
    drawRectangle(spire.x - Math.floor(width / 2), top, width, screenHeight - top, color);
  }
  drawRectangle(spire.x, spire.top - spire.mastHeight, 1, spire.mastHeight, color);
}

/** The groups of windows lit by now: `lit` of them, 0..1. */
function drawWindows(lit: number, skylineX: number): void {
  windowLayers.forEach((layer, group) => {
    if (group < lit * windowLayers.length) {
      drawingContext.drawImage(layer, skylineX, 0);
    }
  });
}

function drawBeacon(elapsed: number, skylineX: number): void {
  const { beacon, spire } = skyline;
  const phase = elapsed / beacon.period;
  if (phase - Math.floor(phase) < beacon.onShare) {
    drawRectangle(
      skylineX + spire.x - 1,
      spire.top - spire.mastHeight - 1,
      beaconWidth,
      2,
      beacon.color,
    );
  }
}
