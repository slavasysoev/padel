// The glass panes of the walls, drawn over the baked walls: of a broken pane only jagged edges
// are left, a cracked one shows its cracks and trembles after a hit. The far and the side glass
// is kept in a layer, redrawn when a pane changes.
import { cameraPan } from '../../config/camera.js';
import { courtLength, courtWidth } from '../../config/court.js';
import { glassLook } from '../../config/materials.js';
import { glass } from '../../config/physics.js';
import { colors, effects } from '../../config/render.js';
import { glare } from '../../config/venue.js';
import { createKeyedLayer, drawingContext, opaque } from '../../gfx/canvas.js';
import { bakePixels, boundsOf } from '../../gfx/paint.js';
import { drawLine, fillPolygon } from '../../gfx/primitives.js';
import { projectToScreen } from '../../gfx/projection.js';
import {
  glassPanes,
  isBackWall,
  paneAt,
  type Crack,
  type GlassPane,
} from '../../game/ball/glass.js';
import { matchState } from '../../game/state.js';
import { CourtWall } from '../../game/types.js';
import { channelsOf } from '../../utils/color.js';
import type { Point } from '../../utils/geometry.js';
import { clamp, fullTurn, linearInterpolation, modulo } from '../../utils/math.js';
import { hashRandom } from '../../utils/random.js';
import { bayerThreshold } from './lighting.js';

/** The tremble's vertical part runs at this share of its frequency and amplitude. */
const trembleVerticalShare = 0.5;

const layerPanes = glassPanes.filter((pane) => pane.wall !== CourtWall.Near);
/** `layerPanes` drawn with the camera pan margin, anew when they look different. */
const drawGlassLayer = createKeyedLayer(cameraPan.marginX, cameraPan.marginY);

/**
 * The far and the side glass: after the background, before everything on the court. The detailed
 * one mirrors the sky and has a glint running along the far wall.
 */
export function drawGlass(isDetailed: boolean): void {
  drawGlassLayer([isDetailed, ...layerPanes.map(paneKey)].join('|'), () => {
    drawPanes(isDetailed);
  });
  if (isDetailed) {
    drawGlint();
  }
}

/** A slanting band of light running along the whole far wall now and then. */
function drawGlint(): void {
  const { period, time, width, lean, alpha, color } = glassLook.glint;
  const share = modulo(matchState.time, period) / time;
  if (share >= 1) {
    return;
  }
  const left = share * (courtWidth + width + lean) - width - lean;
  drawingContext.globalAlpha = alpha;
  for (const pane of layerPanes) {
    if (pane.wall !== CourtWall.Far || pane.isBroken) {
      continue;
    }
    const point = (x: number, z: number): Point =>
      wallPoint(pane.wall, clamp(x, pane.from, pane.to), z, trembleShift(pane));
    fillPolygon(
      [
        point(left, 0),
        point(left + width, 0),
        point(left + width + lean, pane.height),
        point(left + lean, pane.height),
      ],
      color,
    );
  }
  drawingContext.globalAlpha = 1;
}

/** Changes whenever the pane looks different. */
function paneKey(pane: GlassPane): string {
  const cracks = pane.cracks.map((crack) => crack.along);
  return [pane.isBroken, ...trembleShift(pane), ...cracks].join(',');
}

function drawPanes(isDetailed: boolean): void {
  for (const pane of layerPanes) {
    const shift = trembleShift(pane);
    const point = (along: number, z: number): Point => wallPoint(pane.wall, along, z, shift);
    if (pane.isBroken) {
      drawBrokenEdges(pane, point);
      continue;
    }
    const outline = [
      point(pane.from, 0),
      point(pane.to, 0),
      point(pane.to, pane.height),
      point(pane.from, pane.height),
    ];
    fillPolygon(outline, colors.glass);
    if (isDetailed) {
      drawReflection(pane);
    }
    if (pane.wall === CourtWall.Far) {
      drawGlare(pane, point);
    }
    drawCracks(pane, point);
  }
}

/** Each pane's reflection, painted once: unshaken, with where it goes. */
const reflections = new WeakMap<GlassPane, { canvas: HTMLCanvasElement; at: Point }>();

/** The sky mirrored in the pane, its streaks and the dust at its foot. */
function drawReflection(pane: GlassPane): void {
  let reflection = reflections.get(pane);
  if (!reflection) {
    reflection = paintReflection(pane);
    reflections.set(pane, reflection);
  }
  const [shiftX, shiftY] = trembleShift(pane);
  const [left, top] = reflection.at;
  drawingContext.drawImage(reflection.canvas, left + shiftX, top + shiftY);
}

function paintReflection(pane: GlassPane): { canvas: HTMLCanvasElement; at: Point } {
  const point = (along: number, z: number): Point => wallPoint(pane.wall, along, z, [0, 0]);
  const corners = [
    point(pane.from, 0),
    point(pane.to, 0),
    point(pane.to, pane.height),
    point(pane.from, pane.height),
  ];
  const bounds = boundsOf(corners);
  // The pane's foot and head at each column, between its two upright edges.
  const [footFrom, footTo, headTo, headFrom] = corners;
  const edgeAt = (from: Point, to: Point, x: number): number => {
    const share = clamp((x - from[0]) / (to[0] - from[0] || 1), 0, 1);
    return linearInterpolation(from[1], to[1], share);
  };
  const isSide = !isBackWall(pane.wall);
  const sky = channelsOf(glassLook.sky);
  const grime = channelsOf(glassLook.grime);
  const canvas = bakePixels(bounds, (x, y) => {
    const foot = edgeAt(footFrom, footTo, x + 1 / 2);
    const head = edgeAt(headFrom, headTo, x + 1 / 2);
    if (y + 1 / 2 > foot || y + 1 / 2 < head) {
      return null;
    }
    const up = ((foot - y) / (foot - head)) * pane.height;
    const isGrime = up < glassLook.grimeHeight && bayerThreshold(x, y) > up / glassLook.grimeHeight;
    const color = isGrime ? grime : sky;
    const alpha = isGrime ? glassLook.grimeAlpha : skyAlphaAt(x, y, up / pane.height, isSide);
    return [...color, Math.round(alpha * opaque)];
  });
  return { canvas, at: [bounds.left, bounds.top] };
}

/** How strongly the sky shows at the pixel, `up` 0..1 of the pane's height. */
function skyAlphaAt(x: number, y: number, up: number, isSide: boolean): number {
  const { bottomAlpha, topAlpha, sideBoost, streakPeriod, streakSlant, streaks } = glassLook;
  const place = modulo(x + y * streakSlant, streakPeriod);
  const streak = streaks.find(({ from, to }) => place >= from && place < to);
  const mirrored = linearInterpolation(bottomAlpha, topAlpha, up) * (isSide ? sideBoost : 1);
  return mirrored + (streak?.alpha ?? 0);
}

/**
 * The near glass is not drawn, except a struck pane for a moment, and its cracks: in front of
 * everything. A broken pane shows only its teeth for the moment.
 */
export function drawNearGlassCracks(): void {
  for (const pane of glassPanes) {
    if (pane.wall !== CourtWall.Near) {
      continue;
    }
    const shift = trembleShift(pane);
    const point = (along: number, z: number): Point => wallPoint(pane.wall, along, z, shift);
    if (pane.isBroken) {
      if (pane.trembleRemaining > 0) {
        drawBrokenEdges(pane, point);
      }
      continue;
    }
    if (pane.trembleRemaining > 0) {
      drawNearGlassFlash(pane, point);
    }
    drawCracks(pane, point);
  }
}

/** A struck near pane is see-through glass for as long as its tremble lasts, fading out with it. */
function drawNearGlassFlash(pane: GlassPane, point: (along: number, z: number) => Point): void {
  drawingContext.globalAlpha = pane.trembleRemaining / glass.trembleTime;
  fillPolygon(
    [
      point(pane.from, 0),
      point(pane.to, 0),
      point(pane.to, pane.height),
      point(pane.from, pane.height),
    ],
    colors.nearGlassFlash,
  );
  drawingContext.globalAlpha = 1;
}

/** A point on the wall, `along` it and `z` up it, m, on the screen moved by `shift`. */
function wallPoint(wall: CourtWall, along: number, z: number, shift: Point): Point {
  let screen: Point;
  if (isBackWall(wall)) {
    screen = projectToScreen(along, wall === CourtWall.Far ? 0 : courtLength, z);
  } else {
    screen = projectToScreen(wall === CourtWall.Left ? 0 : courtWidth, along, z);
  }
  return [screen[0] + shift[0], screen[1] + shift[1]];
}

/** How far the pane is shaken this frame, pixels; it calms down as the tremble runs out. */
function trembleShift(pane: GlassPane): Point {
  if (pane.trembleRemaining <= 0) {
    return [0, 0];
  }
  const { amplitude, frequency } = effects.glassTremble;
  return trembleOffset((amplitude * pane.trembleRemaining) / glass.trembleTime, frequency);
}

/** A wall trembling up to `strength` pixels, `frequency` times a second: its shift this frame. */
export function trembleOffset(strength: number, frequency: number): Point {
  const phase = fullTurn * frequency * matchState.time;
  return [
    Math.round(Math.sin(phase) * strength),
    Math.round(Math.sin(phase * trembleVerticalShare) * strength * trembleVerticalShare),
  ];
}

/** What is left of a broken pane: teeth of glass along its frame, each of its own length. */
function drawBrokenEdges(pane: GlassPane, point: (along: number, z: number) => Point): void {
  const { teeth, depth } = effects.brokenGlass;
  const { from, to, height } = pane;
  // Each tooth reaches its own length into the hole, the same every frame.
  let toothIndex = 0;
  const reach = (): number => (depth * (1 + hashRandom(from + toothIndex++, height))) / 2;
  const tooth = (first: Point, second: Point, tip: Point): void => {
    fillPolygon([point(...first), point(...second), point(...tip)], colors.glassEdge);
  };
  for (let index = 0; index < teeth; index++) {
    const share = (offset: number): number => (index + offset) / teeth;
    const along = (offset: number): number => from + (to - from) * share(offset);
    const z = (offset: number): number => height * share(offset);
    const middle = 1 / 2;
    tooth([along(0), 0], [along(1), 0], [along(middle), reach()]);
    tooth([along(0), height], [along(1), height], [along(middle), height - reach()]);
    tooth([from, z(0)], [from, z(1)], [from + reach(), z(middle)]);
    tooth([to, z(0)], [to, z(1)], [to - reach(), z(middle)]);
  }
}

/** The glare stripes that start on this pane of the far wall. */
function drawGlare(pane: GlassPane, point: (along: number, z: number) => Point): void {
  for (let index = 0; index < glare.count; index++) {
    const x = glare.startX + index * glare.step;
    if (paneAt(CourtWall.Far, x) !== pane) {
      continue;
    }
    fillPolygon(
      [
        point(x, glare.bottomZ),
        point(x + glare.width, glare.bottomZ),
        point(x + glare.width + glare.lean, glare.topZ),
        point(x + glare.lean, glare.topZ),
      ],
      colors.glassGlare,
    );
  }
}

function drawCracks(pane: GlassPane, point: (along: number, z: number) => Point): void {
  for (const crack of pane.cracks) {
    drawCrack(crack, (along, z) =>
      point(clamp(along, pane.from, pane.to), clamp(z, 0, pane.height)),
    );
  }
}

/**
 * A spider web from where the ball struck: jagged rays, the same every frame (they follow from
 * where the crack is), joined by rings.
 */
function drawCrack(crack: Crack, point: (along: number, z: number) => Point): void {
  const { rays, segments, radius, minShare, bend, innerRing, outerRing, outerRingSize } =
    effects.glassCracks;
  const length = radius * (minShare + (1 - minShare) * crack.size);
  const random = (index: number): number => hashRandom(crack.along + index, crack.z);
  // ray → its points from the center out, on the wall, m.
  const webs: [number, number][][] = [];
  for (let ray = 0; ray < rays; ray++) {
    let angle = ((ray + random(ray)) / rays) * fullTurn;
    const web: [number, number][] = [[crack.along, crack.z]];
    for (let segment = 1; segment <= segments; segment++) {
      angle += (random(ray * segments + segment) * 2 - 1) * bend;
      const [along, z] = web[web.length - 1];
      const step = length / segments;
      web.push([along + Math.cos(angle) * step, z + Math.sin(angle) * step]);
    }
    webs.push(web);
    for (let segment = 1; segment < web.length; segment++) {
      drawLine(point(...web[segment - 1]), point(...web[segment]), colors.glassCrack);
    }
  }
  const rings = crack.size < outerRingSize ? [innerRing] : [innerRing, outerRing];
  for (const share of rings) {
    const index = Math.max(1, Math.round(share * segments));
    for (let ray = 0; ray < rays; ray++) {
      // Not every pair of rays is joined.
      if (random(rays * segments + ray + index) < 1 / 2) {
        continue;
      }
      const next = webs[(ray + 1) % rays];
      drawLine(point(...webs[ray][index]), point(...next[index]), colors.glassCrack);
    }
  }
}
