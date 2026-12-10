// The big shapes the abilities let off: a ring on the floor and a flash of light as an ability is
// used, a flash where a shot ability is hit or its ball does its trick, the scorch a fire ball
// leaves, the cracks of a stomp and the ice under a frozen player. The particles that go with them
// are in particles.ts.
import { effects } from '../../config/render.js';
import { drawingContext } from '../../gfx/canvas.js';
import { drawCross, drawFloorRing, drawLine, fillPolygon } from '../../gfx/primitives.js';
import { depthScale, projectToScreen } from '../../gfx/projection.js';
import { matchState } from '../../game/state.js';
import type { Ability, Player } from '../../game/types.js';
import type { Point, Position, Position3D } from '../../utils/geometry.js';
import { clamp, fullTurn, itemAt } from '../../utils/math.js';
import { hashRandom } from '../../utils/random.js';
import { bayerThreshold } from '../court/lighting.js';
import { drawFlare, drawFloorGlow } from './glow.js';
import { spawnBurst } from './particles.js';

/** A flash `radius` pixels across (at full scale) lasting `duration` s; `colors` — core, light, rays. */
type Flash = Position3D & {
  colors: readonly string[];
  radius: number;
  duration: number;
  elapsed: number;
};
type Ring = Position & { colors: readonly string[]; radius: number; elapsed: number };
/** Broken floor: jagged lines from the middle out, screen pixels. */
type Cracks = Position & { paths: Point[][]; elapsed: number };

const { abilityFlash, scorch, stompCracks, frostPatch } = effects;
/** Points along a cast's ring, and around a patch on the floor. */
const ringPoints = 48;
const patchPoints = 14;
/** A patch's rim comes in from its radius by up to this share. */
const patchJag = 0.35;
/** A scorch's crack is of this many straight pieces at most. */
const scorchSegments = 3;
/** Glints on a frozen patch. */
const frostGlints = 6;
/** The light of a cast, a scorch and a frozen player on the floor: how strong, how far. */
const castLightAlpha = 0.5;
const scorchLight = { alpha: 0.55, radius: 1.4 };
const frostLight = { alpha: 0.3, radius: 1.1 };

const flashes: Flash[] = [];
const rings: Ring[] = [];
const scorches: Cracks[] = [];
const stomps: Cracks[] = [];
const frozenSince = new WeakMap<Player, number>();
let lastHitFlashTime = -Infinity;

/** The ability is used at `at`: a ring on the floor and a flash at the chest. */
export function addCast(ability: Ability, at: Position): void {
  const spec = effects.cast[ability];
  rings.push({ ...at, colors: spec.colors, radius: spec.ringRadius, elapsed: 0 });
  flashes.push({
    ...at,
    z: abilityFlash.chestHeight,
    colors: spec.colors,
    radius: spec.flashRadius,
    duration: effects.castDuration,
    elapsed: 0,
  });
}

/** A flash of the ability's colors on the floor, where its ball does its trick. */
export function addFloorFlash(ability: Ability, at: Position): void {
  const spec = effects.cast[ability];
  flashes.push({
    ...at,
    z: 0,
    colors: spec.colors,
    radius: spec.flashRadius,
    duration: abilityFlash.hit.duration,
    elapsed: 0,
  });
}

/**
 * A flash where the ball is hit with the shot ability; bigger as a berserk's rage has grown. Not
 * more often than `minGap`, or a rally of hits in a rage would never stop flashing.
 */
export function addHitFlash(ability: Ability, at: Position3D, rage: number): void {
  const { radius, perRage, duration, minGap } = abilityFlash.hit;
  if (matchState.time - lastHitFlashTime < minGap) {
    return;
  }
  lastHitFlashTime = matchState.time;
  flashes.push({
    ...at,
    colors: effects.cast[ability].colors,
    radius: radius + perRage * rage,
    duration,
    elapsed: 0,
  });
}

export function addScorch(at: Position): void {
  const { cracks, radius } = scorch;
  scorches.push(cracksAt(at, cracks, radius, radius / scorchSegments, stompCracks.bend));
}

export function addStompCracks(at: Position): void {
  const { rays, radius, segment, bend } = stompCracks;
  stomps.push(cracksAt(at, rays, radius, segment, bend));
}

function cracksAt(
  { x, y }: Position,
  rays: number,
  radius: number,
  segment: number,
  bend: number,
): Cracks {
  const paths = Array.from({ length: rays }, (_, ray) => {
    const heading = ((ray + Math.random()) / rays) * fullTurn;
    const length = (radius * (1 + Math.random())) / 2;
    const end = { x, y };
    const path = [projectToScreen(end.x, end.y, 0)];
    for (let along = segment; along <= length; along += segment) {
      const angle = heading + (Math.random() * 2 - 1) * bend;
      end.x += Math.cos(angle) * segment;
      end.y += Math.sin(angle) * segment;
      path.push(projectToScreen(end.x, end.y, 0));
    }
    return path;
  });
  return { x, y, paths, elapsed: 0 };
}

export function updateAbilityBlasts(step: number): void {
  advance(flashes, step, (flash) => flash.duration);
  advance(rings, step, () => effects.castDuration);
  advance(scorches, step, () => scorch.lifetime);
  advance(stomps, step, () => stompCracks.lifetime);
  for (const mark of scorches) {
    const isSmoking = mark.elapsed < effects.smoulderTime;
    if (isSmoking && Math.random() < effects.smoulderRate * step) {
      spawnBurst(effects.smoulder, { x: mark.x, y: mark.y, z: 0 });
    }
  }
  for (const player of matchState.players) {
    if (player.slowRemaining <= 0) {
      frozenSince.delete(player);
    } else if (!frozenSince.has(player)) {
      frozenSince.set(player, matchState.time);
    }
  }
}

/** How far the frost has crept over a frozen player and the floor around, 0..1; 0 if not frozen. */
export function frostShareOf(player: Player): number {
  const since = frozenSince.get(player);
  return since === undefined ? 0 : clamp((matchState.time - since) / frostPatch.growTime, 0, 1);
}

/** Moves the shapes on and drops those that have run their time. */
function advance<T extends { elapsed: number }>(
  shapes: T[],
  step: number,
  durationOf: (shape: T) => number,
): void {
  let kept = 0;
  for (const shape of shapes) {
    shape.elapsed += step;
    if (shape.elapsed < durationOf(shape)) {
      shapes[kept++] = shape;
    }
  }
  shapes.length = kept;
}

/** The scorches, cracks, ice and the casts' rings on the floor; under the players. */
export function drawAbilityFloor(): void {
  for (const mark of scorches) {
    drawScorch(mark);
  }
  for (const mark of stomps) {
    // They close up from their ends as they go.
    const share = Math.min(1, (stompCracks.lifetime - mark.elapsed) / stompCracks.fadeTime);
    drawCracks(mark, share, stompCracks.color, stompCracks.edge);
  }
  for (const player of matchState.players) {
    drawFrostPatch(player);
  }
  for (const ring of rings) {
    const progress = ring.elapsed / effects.castDuration;
    drawingContext.globalAlpha = 1 - progress;
    drawFloorRing(ring.x, ring.y, ring.radius * Math.sqrt(progress), ringPoints, ring.colors, 2);
  }
  drawingContext.globalAlpha = 1;
}

/** A jagged round of floor around the point, on the screen. */
function patchAround({ x, y }: Position, radius: number): Point[] {
  return Array.from({ length: patchPoints }, (_, point) => {
    const angle = (point / patchPoints) * fullTurn;
    const reach = radius * (1 - patchJag * hashRandom(point, patchPoints));
    return projectToScreen(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 0);
  });
}

/** A burnt patch, its cracks glowing and cooling down. */
function drawScorch(mark: Cracks): void {
  drawingContext.globalAlpha =
    scorch.alpha * Math.min(1, (scorch.lifetime - mark.elapsed) / scorch.fadeTime);
  fillPolygon(patchAround(mark, scorch.radius), scorch.color);
  const cooled = mark.elapsed / scorch.coolTime;
  if (cooled < 1) {
    drawingContext.globalAlpha = 1;
    drawCracks(mark, 1, itemAt(scorch.glow, cooled));
  }
  drawingContext.globalAlpha = 1;
}

/** The cracks out to `share` of their length, their near edges catching the light if `edge`. */
function drawCracks(mark: Cracks, share: number, color: string, edge?: string): void {
  if (edge) {
    drawPaths(mark.paths, share, edge, 1);
  }
  drawPaths(mark.paths, share, color, 0);
}

/** Each path out to `share` of its length, `drop` pixels below. */
function drawPaths(paths: Point[][], share: number, color: string, drop: number): void {
  for (const path of paths) {
    const shown = Math.round((path.length - 1) * share);
    for (let index = 0; index < shown; index++) {
      const [fromX, fromY] = path[index];
      const [toX, toY] = path[index + 1];
      drawLine([fromX, fromY + drop], [toX, toY + drop], color);
    }
  }
}

function drawFrostPatch(player: Player): void {
  const share = frostShareOf(player);
  if (share === 0) {
    return;
  }
  const radius = frostPatch.radius * share;
  drawingContext.globalAlpha = frostPatch.alpha;
  fillPolygon(
    patchAround(player, radius),
    frostPatch.colors[1],
    (x, y) => bayerThreshold(x, y) < 1 / 2,
  );
  for (let glint = 0; glint < frostGlints; glint++) {
    const angle = hashRandom(glint, frostGlints) * fullTurn;
    const reach = radius * hashRandom(frostGlints, glint);
    const [x, y] = projectToScreen(
      player.x + Math.cos(angle) * reach,
      player.y + Math.sin(angle) * reach,
      0,
    );
    drawCross(Math.round(x), Math.round(y), frostPatch.colors[0]);
  }
  drawingContext.globalAlpha = 1;
}

/** The light the shapes throw on the floor; drawn above the light of the place. */
export function drawAbilityLights(): void {
  for (const ring of rings) {
    const progress = ring.elapsed / effects.castDuration;
    drawFloorGlow(ring, ring.radius, ring.colors[1], castLightAlpha * (1 - progress));
  }
  for (const mark of scorches) {
    const heat = 1 - mark.elapsed / scorch.coolTime;
    if (heat > 0) {
      drawFloorGlow(mark, scorchLight.radius, scorch.glow[2], scorchLight.alpha * heat);
    }
  }
  for (const player of matchState.players) {
    const share = frostShareOf(player);
    if (share > 0) {
      drawFloorGlow(player, frostLight.radius, frostPatch.colors[2], frostLight.alpha * share);
    }
  }
}

/** The flashes of light; drawn above the light of the place. */
export function drawAbilityFlashes(): void {
  for (const flash of flashes) {
    const progress = flash.elapsed / flash.duration;
    const [x, y] = projectToScreen(flash.x, flash.y, flash.z);
    const radius = flash.radius * depthScale(flash.y);
    drawFlare(Math.round(x), Math.round(y), {
      radius: radius * (1 + progress / 2),
      rays: abilityFlash.rays,
      rayLength: radius * (1 + progress) * 2,
      turn: flash.elapsed * abilityFlash.turnRate,
      seed: flash.x,
      colors: flash.colors,
      alpha: 1 - progress,
    });
  }
}
