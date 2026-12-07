// The big shapes the abilities let off: a ring on the floor and a comic star as an ability is
// used, a star where a shot ability is hit or its ball does its trick, and the scorch a fire ball
// leaves on the floor. The sparkles that go with them are the particles of effects.ts.
import { effects } from '../../config/render.js';
import { drawingContext } from '../../gfx/canvas.js';
import { drawFloorRing, fillPolygon, fillStar } from '../../gfx/primitives.js';
import { depthScale, projectToScreen } from '../../gfx/projection.js';
import { matchState } from '../../game/state.js';
import type { Ability } from '../../game/types.js';
import type { Point, Position, Position3D } from '../../utils/geometry.js';
import { fullTurn } from '../../utils/math.js';

/** A comic star `radius` pixels across (at full scale) lasting `duration` s; `colors` — core, middle, rim. */
type Star = Position & {
  z: number;
  colors: readonly string[];
  radius: number;
  duration: number;
  elapsed: number;
};
type Ring = Position & { colors: readonly string[]; radius: number; elapsed: number };
type Scorch = Position & { elapsed: number };

const { abilityStar, scorch } = effects;
/** Points along a cast's ring, and around a scorch. */
const ringPoints = 48;
const scorchPoints = 10;
/** A star fades over the last this share of its life. */
const starFadeShare = 0.5;

const stars: Star[] = [];
const rings: Ring[] = [];
const scorches: Scorch[] = [];
let lastHitStarTime = -Infinity;

/** The ability is used at `at`: a ring on the floor and a star at the chest. */
export function addCast(ability: Ability, at: Position): void {
  const spec = effects.cast[ability];
  rings.push({ ...at, colors: spec.colors, radius: spec.ringRadius, elapsed: 0 });
  stars.push({
    ...at,
    z: abilityStar.chestHeight,
    colors: spec.colors,
    radius: spec.starRadius,
    duration: effects.castDuration,
    elapsed: 0,
  });
}

/** A star of the ability's colors on the floor, where its ball does its trick. */
export function addFloorStar(ability: Ability, at: Position): void {
  const spec = effects.cast[ability];
  stars.push({
    ...at,
    z: 0,
    colors: spec.colors,
    radius: spec.starRadius,
    duration: abilityStar.hit.duration,
    elapsed: 0,
  });
}

/**
 * A star where the ball is hit with the shot ability; bigger as a berserk's rage has grown. Not
 * more often than `minGap`, or a rally of hits in a rage would never stop flashing.
 */
export function addHitStar(ability: Ability, at: Position3D, rage: number): void {
  const { radius, perRage, duration, minGap } = abilityStar.hit;
  if (matchState.time - lastHitStarTime < minGap) {
    return;
  }
  lastHitStarTime = matchState.time;
  stars.push({
    ...at,
    colors: effects.cast[ability].colors,
    radius: radius + perRage * rage,
    duration,
    elapsed: 0,
  });
}

export function addScorch(at: Position): void {
  scorches.push({ ...at, elapsed: 0 });
}

export function updateAbilityBlasts(step: number): void {
  advance(stars, step, (star) => star.duration);
  advance(rings, step, () => effects.castDuration);
  advance(scorches, step, () => scorch.lifetime);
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

/** The casts' rings growing and fading, and the scorches on the floor; under the players. */
export function drawAbilityFloor(): void {
  for (const mark of scorches) {
    drawScorch(mark);
  }
  for (const ring of rings) {
    const progress = ring.elapsed / effects.castDuration;
    drawingContext.globalAlpha = 1 - progress;
    drawFloorRing(ring.x, ring.y, ring.radius * Math.sqrt(progress), ringPoints, ring.colors, 2);
  }
  drawingContext.globalAlpha = 1;
}

/** A dark patch with a glow in its middle, cooling down. */
function drawScorch(mark: Scorch): void {
  const left = 1 - mark.elapsed / scorch.lifetime;
  const patch = (radius: number): Point[] =>
    Array.from({ length: scorchPoints }, (_, point) => {
      const angle = (point / scorchPoints) * fullTurn;
      return projectToScreen(
        mark.x + Math.cos(angle) * radius,
        mark.y + Math.sin(angle) * radius,
        0,
      );
    });
  drawingContext.globalAlpha = scorch.alpha * left;
  fillPolygon(patch(scorch.radius), scorch.color);
  drawingContext.globalAlpha = left * left;
  fillPolygon(patch(scorch.glowRadius), scorch.glow);
  drawingContext.globalAlpha = 1;
}

/** The comic stars: outlined in black, three layers inward, popping in and spinning; drawn above the light. */
export function drawAbilityStars(): void {
  for (const star of stars) {
    const progress = star.elapsed / star.duration;
    const [screenX, screenY] = projectToScreen(star.x, star.y, star.z);
    const center: Point = [Math.round(screenX), Math.round(screenY)];
    const radius = star.radius * depthScale(star.y) * (1 + abilityStar.pop * (1 - progress) ** 2);
    const turn = star.elapsed * abilityStar.turnRate;
    drawingContext.globalAlpha =
      progress < starFadeShare ? 1 : (1 - progress) / (1 - starFadeShare);
    drawStarLayer(center, radius + abilityStar.outline, turn, abilityStar.outlineColor);
    drawStarLayer(center, radius, turn, star.colors[2]);
    drawStarLayer(center, radius * abilityStar.layers.middle, turn, star.colors[1]);
    drawStarLayer(center, radius * abilityStar.layers.core, turn, star.colors[0]);
  }
  drawingContext.globalAlpha = 1;
}

function drawStarLayer(center: Point, radius: number, turn: number, color: string): void {
  const { spikes, innerShare } = abilityStar;
  fillStar(center, spikes, radius * innerShare, turn, color, () => radius);
}
