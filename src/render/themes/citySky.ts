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
import {
  contextOf,
  createCanvas,
  drawFrameLayer,
  drawingContext,
  drawInto,
  fitToFrame,
  keepFrameSize,
  renderFrameLayer,
} from '../../gfx/canvas.js';
import { frame, onFrameResize } from '../../gfx/frame.js';
import { drawRectangle, fillCircle, fillEllipse } from '../../gfx/primitives.js';
import { mixColors } from '../../utils/color.js';
import { isBeaconOn, linearInterpolation, modulo } from '../../utils/math.js';
import { randomPick, seededRandom } from '../../utils/random.js';
import { bakeEllipseGlow, cyclePosition } from '../court/lighting.js';
import { drawCityCars } from './cityCars.js';
import {
  buildDistrict,
  districtTop,
  drawDistrictBeacons,
  drawDistrictGround,
  drawDistrictHouses,
} from './cityDistrict.js';
import { drawSkyBands } from './skyBands.js';

const farSeed = 53;
const nearSeed = 71;
const windowSeed = 97;
const windowSeedStep = 7919;
const windowSeedRange = 100000;
/** A crown is this many pixels tall; a setback narrows the spire by this much on each side. */
const crownHeight = 3;
const setbackInset = 2;
const beaconWidth = 3;

type Block = { x: number; top: number; width: number };
/**
 * A sky baked in its colors: the bands, sun and clouds; then, wider than the frame, the skyline with
 * the streets of the district, and the district's houses: its cars drive between the two.
 */
type BakedSky = {
  layer: HTMLCanvasElement;
  skyline: HTMLCanvasElement;
  houses: HTMLCanvasElement;
};

const skyCanvas = createCanvas(1, 1);
const skyContext = keepFrameSize(contextOf(skyCanvas));
const bakedSkies = new Map<CitySkyName, BakedSky>();
let farBlocks: Block[] = [];
let nearBlocks: Block[] = [];
/** The windows in groups by the moment they light up, each group baked on its own layer. */
let windowLayers: HTMLCanvasElement[] = [];
let sunGlow: HTMLCanvasElement | null = null;
onFrameResize(() => {
  bakedSkies.clear();
  nearBlocks = [];
});

/** The sky of the evening `elapsed` s into the match; panX is the camera's pan, pixels. */
export function citySkyImage(elapsed: number, panX: number): HTMLCanvasElement {
  const { from, to, fraction } = cyclePosition(cityLight, elapsed);
  const skylineShift = Math.round(-panX * skyline.parallax);
  const lit = linearInterpolation(from.windows, to.windows, fraction);
  /** Draws a part of this sky, and the same one of the next sky fading in over it. */
  const drawFading = (draw: (baked: BakedSky) => void): void => {
    draw(bakedSky(from.sky));
    if (to.sky !== from.sky && fraction > 0) {
      drawingContext.globalAlpha = fraction;
      draw(bakedSky(to.sky));
      drawingContext.globalAlpha = 1;
    }
  };
  drawInto(skyContext, () => {
    drawFading((baked) => {
      drawFrameLayer(baked.layer);
    });
    drawingContext.save();
    drawingContext.translate(skylineShift, 0);
    drawFading((baked) => {
      drawFrameLayer(baked.skyline, skyline.margin);
    });
    const shadow = mixColors(
      citySkies[from.sky].district.shadow,
      citySkies[to.sky].district.shadow,
      fraction,
    );
    drawCityCars(elapsed, lit, shadow);
    drawFading((baked) => {
      drawFrameLayer(baked.houses, skyline.margin);
    });
    drawWindows(lit);
    drawDistrictBeacons(elapsed);
    drawBeacon(elapsed);
    drawingContext.restore();
  });
  return skyCanvas;
}

function bakedSky(name: CitySkyName): BakedSky {
  if (nearBlocks.length === 0) {
    buildSkyline();
  }
  let baked = bakedSkies.get(name);
  if (!baked) {
    const sky = citySkies[name];
    baked = {
      layer: renderFrameLayer(() => {
        drawSkyBands(sky.bands);
        drawSun(sky.sunY);
        drawClouds(sky.clouds);
      }),
      skyline: renderFrameLayer(() => {
        drawBlocks(farBlocks, sky.farBuildings);
        drawBlocks(nearBlocks, sky.nearBuildings);
        drawSpire(sky.nearBuildings);
        drawDistrictGround(sky.district, sky.nearBuildings, skyline.margin);
      }, skyline.margin),
      houses: renderFrameLayer(() => {
        drawDistrictHouses(sky.district, sky.nearBuildings);
      }, skyline.margin),
    };
    bakedSkies.set(name, baked);
  }
  return baked;
}

function drawSun(centerY: number): void {
  const { glowRadius } = citySun;
  sunGlow ??= bakeEllipseGlow(
    glowRadius,
    glowRadius,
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

/** Towers in rows across the skyline, wider than the frame, the near towers' windows, and the district. */
function buildSkyline(): void {
  farBlocks = buildRow(skyline.far, farSeed);
  nearBlocks = buildRow(skyline.near, nearSeed);
  const contexts = Array.from({ length: skyline.windowGroups }, () =>
    fitToFrame(contextOf(createCanvas(1, 1)), skyline.margin),
  );
  windowLayers = contexts.map((context) => context.canvas);
  const { windowStep } = skyline;
  for (const block of nearBlocks) {
    // Its own generator: the windows do not depend on how many towers the frame has.
    const random = seededRandom(windowSeed + modulo(block.x * windowSeedStep, windowSeedRange));
    for (let y = block.top + windowStep; y < districtTop; y += windowStep) {
      for (let x = block.x + 2; x < block.x + block.width - 1; x += windowStep) {
        if (random() < skyline.windowChance) {
          const context = randomPick(contexts, random);
          context.fillStyle = randomPick(skyline.windowColors, random);
          context.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  for (const light of buildDistrict(skyline.margin)) {
    const context = contexts[Math.floor(light.share * contexts.length)];
    context.fillStyle = light.color;
    context.fillRect(light.x, light.y, light.width, light.height);
  }
  // The spire's crown lights up first.
  const { spire } = skyline;
  const crownWidth = spire.width - 2 * setbackInset * (spire.setbacks - 1);
  contexts[0].fillStyle = spire.crown;
  contexts[0].fillRect(spire.x - Math.floor(crownWidth / 2), spire.top, crownWidth, crownHeight);
}

/** A row of towers laid from the screen's left edge both ways, so that a wider frame only adds to it. */
function buildRow(shape: typeof skyline.far, seed: number): Block[] {
  const blocks: Block[] = [];
  const addUntil = (random: () => number, isFull: (x: number) => boolean, side: 1 | -1): void => {
    const between = (min: number, max: number): number => Math.round(min + (max - min) * random());
    for (let x = 0; !isFull(x);) {
      const width = between(shape.minWidth, shape.maxWidth);
      blocks.push({
        x: side === 1 ? x : x - width,
        top: between(shape.minTop, shape.maxTop),
        width,
      });
      x += side * width;
    }
  };
  addUntil(seededRandom(seed), (x) => x >= frame.right + skyline.margin, 1);
  addUntil(seededRandom(seed + 1), (x) => x <= frame.left - skyline.margin, -1);
  return blocks;
}

function drawBlocks(blocks: readonly Block[], color: string): void {
  for (const block of blocks) {
    drawRectangle(block.x, block.top, block.width, frame.bottom - block.top, color);
  }
}

/** The tall tower in setbacks, narrowing toward its top, a mast above. */
function drawSpire(color: string): void {
  const { spire } = skyline;
  for (let setback = 0; setback < spire.setbacks; setback++) {
    const width = spire.width - 2 * setbackInset * setback;
    const top = spire.top + (spire.setbacks - 1 - setback) * spire.setbackStep;
    drawRectangle(spire.x - Math.floor(width / 2), top, width, frame.bottom - top, color);
  }
  drawRectangle(spire.x, spire.top - spire.mastHeight, 1, spire.mastHeight, color);
}

/** The groups of windows lit by now: `lit` of them, 0..1. */
function drawWindows(lit: number): void {
  windowLayers.forEach((layer, group) => {
    if (group < lit * windowLayers.length) {
      drawFrameLayer(layer, skyline.margin);
    }
  });
}

function drawBeacon(elapsed: number): void {
  const { beacon, spire } = skyline;
  if (isBeaconOn(elapsed, beacon.period, beacon.onShare)) {
    drawRectangle(spire.x - 1, spire.top - spire.mastHeight - 1, beaconWidth, 2, beacon.color);
  }
}
