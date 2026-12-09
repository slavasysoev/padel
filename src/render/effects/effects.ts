// Short-lived effects in the world: sparks of a hit and of partners knocking together, glints
// off the glass, dust of bounces, steps and landings, and the ball's trail; the power shot's
// starburst and flash, and the stomp's shockwave; the sparkles, auras and trails of the other
// abilities. They run on the game time, so they freeze on pause.
import { courtLength, courtWidth } from '../../config/court.js';
import {
  abilityColors,
  ballLook,
  bigBallDepthScale,
  colors,
  effects,
  type BallTrail,
  type Burst,
} from '../../config/render.js';
import { groundFarY } from '../../config/venue.js';
import { drawingContext } from '../../gfx/canvas.js';
import { footDownFrames } from '../../gfx/character/types.js';
import {
  drawCross,
  drawFloorRing,
  drawLine,
  drawRectangle,
  fillPolygon,
  fillStar,
  fillScreen,
} from '../../gfx/primitives.js';
import { depthScale, isBehindGround, projectToScreen } from '../../gfx/projection.js';
import { ballSprites } from '../../gfx/sprites.js';
import { ball, displayState, matchState, rallyState } from '../../game/state.js';
import { alongWall, isBackWall, paneAt, type GlassPane } from '../../game/ball/glass.js';
import { speedOf } from '../../game/geometry.js';
import { jumpOf } from '../../game/shots/shots.js';
import { Ability, ImpactKind, Phase, type Impact, type Player } from '../../game/types.js';
import type { Point, Position, Position3D } from '../../utils/geometry.js';
import { fullTurn } from '../../utils/math.js';
import { hashRandom } from '../../utils/random.js';
import {
  addCast,
  addFloorStar,
  addHitStar,
  addScorch,
  updateAbilityBlasts,
} from './abilityBlasts.js';
import { strideFrameOf } from '../players/figure.js';

type Particle = Position3D & {
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  gravity: number;
  /** Time left, s; the particle fades out as it runs down. */
  remaining: number;
  lifetime: number;
  color: string;
  isSparkle: boolean;
};

/**
 * A power shot's burst, or a stomp's shockwave; `elapsed` since it began, s; `seed` shapes
 * the burst.
 */
type Blast = Position3D & { kind: ImpactKind; elapsed: number; seed: number };

/** How much a particle's speed, rise and lifetime may fall short of the burst's, as a share. */
const spread = { speed: 0.5, rise: 0.5, lifetime: 0.3 };
/** Embers of an armed power shot rise from up to this height, m: the whole body. */
const auraHeight = 1.7;
/** A sparkle is a cross while younger than this share of its life, then a dot. */
const sparkleCrossLife = 0.5;
/** Points along a shockwave ring. */
const ringPoints = 56;
/** How fast the burst's colors flicker, steps a second; how fast it turns, radians a second. */
const burstColorFps = 20;
const burstTurnRate = 0.4;
/** Halftone dots this far to a side (as the cosine of their angle) take its color. */
const halftoneSideShare = 0.3;
/** Seeds of the bursts' shapes are drawn from 0 to this. */
const seedRange = 1000;
/** Snow falls around a frozen player this wide, m. */
const frostSpread = 0.6;
/** The colors of a shot ability: its sparkles, the aura while armed, its trail. */
const shotAbilityColors: Partial<Record<Ability, readonly string[]>> = {
  [Ability.PowerShot]: effects.powerColors,
  [Ability.CurveShot]: abilityColors.curve,
  [Ability.HeavyShot]: abilityColors.heavy,
  [Ability.FireBall]: abilityColors.fire,
  [Ability.Decoy]: abilityColors.decoy,
  [Ability.Berserk]: abilityColors.rage,
};

/** No streams off the ball. */
const noTrails: readonly BallTrail[] = [];
const particles: Particle[] = [];
const blasts: Blast[] = [];
/** Time left of the white flash of a power shot, s. */
let flashRemaining = 0;
/** Recent ball positions with the game time they were taken at, oldest first. */
const trail: (Position3D & { time: number })[] = [];
let trailPhase: Phase = Phase.Serve;
/** The ball hit with a shot ability has not touched the floor yet. */
let isFirstBounceOfAbility = false;
const strideFrameByPlayer = new WeakMap<Player, number>();
const jumpingPlayers = new WeakSet<Player>();

/** Spawns the effects of this frame and moves them by `step` of game time. */
export function updateEffects(step: number): void {
  for (const impact of displayState.impacts) {
    spawnImpact(impact);
  }
  for (const player of matchState.players) {
    spawnPlayerDust(player, step);
    spawnAuras(player, step);
  }
  spawnBallTrails(step);
  updateAbilityBlasts(step);
  let kept = 0;
  for (const particle of particles) {
    moveParticle(particle, step);
    if (particle.remaining > 0) {
      particles[kept++] = particle;
    }
  }
  particles.length = kept;
  kept = 0;
  for (const blast of blasts) {
    blast.elapsed += step;
    if (blastProgress(blast) < 1) {
      blasts[kept++] = blast;
    }
  }
  blasts.length = kept;
  flashRemaining = Math.max(0, flashRemaining - step);
  recordTrail(matchState.time);
}

/** What streams off the ball in flight after a hit with a shot ability, and off its decoy. */
function spawnBallTrails(step: number): void {
  if (!isBallInFlight()) {
    return;
  }
  const shotAbility = rallyState.lastShotAbility;
  const trails = shotAbility ? (effects.ballTrails[shotAbility] ?? noTrails) : noTrails;
  for (const { burst, rate, sway = 0 } of trails) {
    if (isSpawnDue(rate * (1 + rallyState.lastRage), step)) {
      spawnBurst(burst, ball, Math.sin(matchState.time * effects.swayRate) * sway);
    }
  }
  const { burst, rate } = effects.decoyTrail;
  if (rallyState.decoy && isSpawnDue(rate, step)) {
    spawnBurst(burst, rallyState.decoy);
  }
}

/**
 * Embers around a player with a power shot armed; sparkles in the ability's colors around one
 * with another shot armed, in a rage or with long arms; snow around a frozen one.
 */
function spawnAuras(player: Player, step: number): void {
  if (player.armedShot === Ability.PowerShot) {
    if (isSpawnDue(effects.powerAuraRate, step)) {
      spawnBurst(effects.powerAura, auraPoint(player));
    }
  } else {
    const auraColors = auraColorsOf(player);
    if (auraColors && isSpawnDue(effects.abilityAuraRate, step)) {
      spawnBurst({ ...effects.powerAura, colors: auraColors }, auraPoint(player));
    }
  }
  if (player.slowRemaining > 0 && isSpawnDue(effects.frostRate, step)) {
    spawnBurst(effects.frost, {
      x: player.x + (Math.random() - 1 / 2) * frostSpread,
      y: player.y,
      z: Math.random() * effects.frostHeight,
    });
  }
}

function auraPoint(player: Player): Position3D {
  return { x: player.x, y: player.y, z: Math.random() * auraHeight };
}

function auraColorsOf(player: Player): readonly string[] | null {
  if (player.armedShot) {
    return shotAbilityColors[player.armedShot] ?? null;
  }
  if (player.berserkRemaining > 0) {
    return abilityColors.rage;
  }
  return player.longArmsRemaining > 0 ? abilityColors.reach : null;
}

/** True `rate` times a second on average: a spawn is due this step. */
function isSpawnDue(rate: number, step: number): boolean {
  return Math.random() < rate * step;
}

function isBallInFlight(): boolean {
  return (
    matchState.phase === Phase.Rally ||
    matchState.phase === Phase.PointOver ||
    matchState.phase === Phase.Replay
  );
}

/** The ball has bounced after a hit with a shot ability: its trick, if it has one. */
function spawnShotAbilityBounce(impact: Impact): void {
  const shotAbility = rallyState.lastShotAbility;
  if (shotAbility === Ability.FireBall) {
    spawnBurst(effects.embers, impact);
    addScorch(impact);
  }
  if (!isFirstBounceOfAbility) {
    return;
  }
  isFirstBounceOfAbility = false;
  if (shotAbility === Ability.CurveShot) {
    const push = Math.sign(ball.velocityX) * effects.curveKickPush;
    spawnBurst(effects.curveKick, impact, push);
    addFloorStar(shotAbility, impact);
  } else if (shotAbility === Ability.HeavyShot) {
    spawnBurst(effects.heavyDrop, impact);
    addFloorStar(shotAbility, impact);
  }
}

function spawnImpact(impact: Impact): void {
  // The net only gives (see sway.ts); a spectator struck in the stands only yells (see stands.ts).
  if (
    impact.kind === ImpactKind.Net ||
    impact.kind === ImpactKind.NetTouch ||
    impact.kind === ImpactKind.Stands
  ) {
    return;
  }
  if (impact.kind === ImpactKind.GlassBreak) {
    spawnShards(impact);
    return;
  }
  if (impact.kind === ImpactKind.Cast) {
    if (impact.ability) {
      spawnCast(impact.ability, impact);
    }
    return;
  }
  if (impact.kind === ImpactKind.ManaDrain) {
    spawnCast(Ability.ManaDrain, impact);
    spawnManaStream(impact);
    return;
  }
  if (impact.kind === ImpactKind.Freeze) {
    spawnCast(Ability.Freeze, impact);
  }
  if (impact.kind === ImpactKind.DecoyPop) {
    addFloorStar(Ability.Decoy, impact);
  }
  if (impact.kind === ImpactKind.Floor) {
    spawnShotAbilityBounce(impact);
  }
  if (impact.kind === ImpactKind.AbilityShot) {
    isFirstBounceOfAbility = true;
    if (rallyState.lastShotAbility) {
      addHitStar(rallyState.lastShotAbility, impact, rallyState.lastRage);
    }
    const sparkleColors =
      rallyState.lastShotAbility && shotAbilityColors[rallyState.lastShotAbility];
    spawnBurst(
      { ...effects.abilityShot, colors: sparkleColors ?? effects.abilityShot.colors },
      impact,
    );
    return;
  }
  if (impact.kind === ImpactKind.Wall) {
    const away = awayFromWall(impact);
    spawnBurst(effects.wall, impact, away.x * effects.wallPush, away.y * effects.wallPush);
    return;
  }
  spawnBurst(effects[impact.kind], impact);
  if (impact.kind === ImpactKind.PowerShot || impact.kind === ImpactKind.Stomp) {
    blasts.push({
      x: impact.x,
      y: impact.y,
      z: impact.z,
      kind: impact.kind,
      elapsed: 0,
      seed: Math.random() * seedRange,
    });
  }
  if (impact.kind === ImpactKind.PowerShot) {
    flashRemaining = effects.flash.duration;
  }
}

/** An ability is used at `at`: its ring and star, and a burst of sparkles around the chest. */
function spawnCast(ability: Ability, at: Impact): void {
  addCast(ability, at);
  spawnBurst(effects.cast[ability].burst, { x: at.x, y: at.y, z: effects.abilityStar.chestHeight });
}

/** 0..1 over the blast's duration. */
function blastProgress(blast: Blast): number {
  const duration =
    blast.kind === ImpactKind.PowerShot ? effects.powerBurst.duration : effects.shockwave.duration;
  return blast.elapsed / duration;
}

/** Direction into the court from the wall nearest to the point. */
function awayFromWall(point: Position3D): Position {
  const walls = [
    { distance: point.x, x: 1, y: 0 },
    { distance: courtWidth - point.x, x: -1, y: 0 },
    { distance: point.y, x: 0, y: 1 },
    { distance: courtLength - point.y, x: 0, y: -1 },
  ];
  return walls.reduce((nearest, wall) => (wall.distance < nearest.distance ? wall : nearest));
}

/** Mana sparkles fly from the drained player to the drainer, arriving as they fade. */
function spawnManaStream(impact: Impact): void {
  const toward = impact.toward ?? impact;
  const { lifetime } = effects.manaDrain;
  spawnBurst(
    effects.manaDrain,
    impact,
    (toward.x - impact.x) / lifetime,
    (toward.y - impact.y) / lifetime,
  );
}

/** The pane the ball broke falls apart: shards from all over it, most out after the ball. */
function spawnShards(impact: Impact): void {
  const pane = impact.wall ? paneAt(impact.wall, alongWall(impact.wall, impact)) : null;
  if (!pane) {
    return;
  }
  const away = awayFromWall(impact);
  const burst = effects.glassShards;
  const shard = { ...burst, count: 1 };
  for (let index = 0; index < burst.count; index++) {
    const direction = Math.random() < effects.glassShardsInward ? 1 : -1;
    const push = varied(effects.glassShardsPush, spread.speed) * direction;
    spawnBurst(shard, pointOnPane(pane, impact), away.x * push, away.y * push);
  }
}

/** A random point of the pane, on its wall. */
function pointOnPane(pane: GlassPane, wallPoint: Position3D): Position3D {
  const along = pane.from + Math.random() * (pane.to - pane.from);
  const z = Math.random() * pane.height;
  return isBackWall(pane.wall) ? { x: along, y: wallPoint.y, z } : { x: wallPoint.x, y: along, z };
}

/** Dust as a running foot comes down, as a player skids to a stop or dives, and as a smash or a dive lands. */
function spawnPlayerDust(player: Player, step: number): void {
  const at = { x: player.x, y: player.y, z: 0 };
  const strideFrame = strideFrameOf(player) ?? -1;
  if (strideFrame !== strideFrameByPlayer.get(player) && footDownFrames.includes(strideFrame)) {
    spawnBurst(effects.step, at);
  }
  strideFrameByPlayer.set(player, strideFrame);
  const isDiving = player.diveRemaining > 0;
  const isSkidding = player.isBraking && speedOf(player) >= effects.skidMinSpeed;
  if ((isSkidding || isDiving) && isSpawnDue(effects.skidRate, step)) {
    // The dust slides on the way the player was running.
    spawnBurst(effects.skid, at, player.velocityX / 2, player.velocityY / 2);
  }
  const isJumping = isDiving || (player.swingRemaining > 0 && jumpOf(player) > 0);
  if (jumpingPlayers.has(player) && !isJumping) {
    spawnBurst(effects.landing, at);
  }
  if (isJumping) {
    jumpingPlayers.add(player);
  } else {
    jumpingPlayers.delete(player);
  }
}

/** `pushX`, `pushY` — speed added to every particle, m/s. */
function spawnBurst(burst: Burst, at: Position3D, pushX = 0, pushY = 0): void {
  for (let index = 0; index < burst.count; index++) {
    const angle = Math.random() * fullTurn;
    const speed = varied(burst.speed, spread.speed);
    const lifetime = varied(burst.lifetime, spread.lifetime);
    particles.push({
      x: at.x,
      y: at.y,
      z: at.z,
      velocityX: Math.cos(angle) * speed + pushX,
      velocityY: Math.sin(angle) * speed + pushY,
      velocityZ: varied(burst.rise, spread.rise),
      gravity: burst.gravity,
      remaining: lifetime,
      lifetime,
      color: burst.colors[Math.floor(Math.random() * burst.colors.length)],
      isSparkle: burst.isSparkle,
    });
  }
}

/** `value` less a random part of up to `share` of it. */
function varied(value: number, share: number): number {
  return value * (1 - share * Math.random());
}

function moveParticle(particle: Particle, step: number): void {
  particle.remaining -= step;
  particle.velocityZ -= particle.gravity * step;
  particle.x += particle.velocityX * step;
  particle.y += particle.velocityY * step;
  particle.z += particle.velocityZ * step;
  if (particle.z < 0 && particle.y >= groundFarY) {
    // Settled on the floor.
    particle.z = 0;
    particle.velocityX = 0;
    particle.velocityY = 0;
    particle.velocityZ = 0;
  }
}

/** The ball in flight leaves a trail; it starts anew when the phase changes, as the ball may jump. */
function recordTrail(now: number): void {
  if (matchState.phase !== trailPhase) {
    trailPhase = matchState.phase;
    trail.length = 0;
  }
  if (isBallInFlight() && (trail.length === 0 || trail[trail.length - 1].time !== now)) {
    trail.push({ x: ball.x, y: ball.y, z: ball.z, time: now });
  }
  while (trail.length > 0 && now - trail[0].time > trailDuration()) {
    trail.shift();
  }
}

export function drawParticles(): void {
  for (const particle of particles) {
    if (isBehindGround(particle)) {
      continue;
    }
    const [x, y] = projectToScreen(particle.x, particle.y, particle.z);
    const life = particle.remaining / particle.lifetime;
    drawingContext.globalAlpha = life;
    if (particle.isSparkle && life > sparkleCrossLife) {
      drawCross(x, y, particle.color);
    } else {
      const size = depthScale(particle.y) > effects.bigParticleDepthScale ? 2 : 1;
      drawRectangle(x, y, size, size, particle.color);
    }
    drawingContext.globalAlpha = 1;
  }
}

/** The stomps' shockwaves: rings on the floor growing and fading; drawn under the players. */
export function drawShockwaves(): void {
  const { radius, colors: ringColors } = effects.shockwave;
  for (const blast of blasts) {
    if (blast.kind !== ImpactKind.Stomp) {
      continue;
    }
    const progress = blastProgress(blast);
    const ringRadius = radius * Math.sqrt(progress);
    drawingContext.globalAlpha = 1 - progress;
    drawFloorRing(blast.x, blast.y, ringRadius, ringPoints, ringColors, 2);
  }
  drawingContext.globalAlpha = 1;
}

/**
 * The power shots' comic-book bursts: dark speed lines across the screen, halftone dots around,
 * and a jagged star outlined in black, blazing white at its heart.
 */
export function drawStarbursts(): void {
  const { duration, pop, fadeFrom } = effects.powerBurst;
  const colorStep = Math.floor(matchState.time * burstColorFps);
  for (const blast of blasts) {
    if (blast.kind !== ImpactKind.PowerShot) {
      continue;
    }
    const progress = blastProgress(blast);
    const [centerX, centerY] = projectToScreen(blast.x, blast.y, blast.z);
    const center: Point = [Math.round(centerX), Math.round(centerY)];
    // It pops in larger (held so through the hit stop), settles, and fades at the end.
    const scale = 1 + pop * (1 - progress) ** 2;
    const fade = progress < fadeFrom ? 1 : 1 - (progress - fadeFrom) / (1 - fadeFrom);
    drawSpeedLines(center, blast.seed, progress);
    drawingContext.globalAlpha = fade;
    drawHalftone(center, scale);
    drawComicStar(center, blast.seed, scale, progress * duration, colorStep);
  }
  drawingContext.globalAlpha = 1;
}

function drawSpeedLines(center: Point, seed: number, progress: number): void {
  const { count, from, length, width, until, color } = effects.powerBurst.speedLines;
  if (progress >= until) {
    return;
  }
  drawingContext.globalAlpha = 1 - progress / until;
  for (let line = 0; line < count; line++) {
    const angle = ((line + hashRandom(seed, line)) / count) * fullTurn;
    const start = from * (1 + hashRandom(line, seed));
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const halfWidth = (width * (1 + hashRandom(seed + 1, line))) / 2;
    const far = start + length;
    fillPolygon(
      [
        [center[0] + cos * start, center[1] + sin * start],
        [center[0] + cos * far - sin * halfWidth, center[1] + sin * far + cos * halfWidth],
        [center[0] + cos * far + sin * halfWidth, center[1] + sin * far - cos * halfWidth],
      ],
      color,
    );
  }
}

/** Dots in a ring, bigger toward the star, cool on the left, warm on the right. */
function drawHalftone(center: Point, scale: number): void {
  const { from, to, step, colors: dotColors } = effects.powerBurst.dots;
  const inner = from * scale;
  for (let offsetY = -to; offsetY <= to; offsetY += step) {
    for (let offsetX = -to; offsetX <= to; offsetX += step) {
      const distance = Math.hypot(offsetX, offsetY);
      if (distance < inner || distance > to) {
        continue;
      }
      const outward = (distance - inner) / (to - inner);
      // Thinning out toward the edge.
      if (hashRandom(offsetX, offsetY) < outward) {
        continue;
      }
      const side = offsetX / distance;
      let color = dotColors.middle;
      if (side < -halftoneSideShare) {
        color = dotColors.cool;
      } else if (side > halftoneSideShare) {
        color = dotColors.warm;
      }
      const size = outward < 1 / 2 ? 2 : 1;
      drawRectangle(center[0] + offsetX, center[1] + offsetY, size, size, color);
    }
  }
}

/** The star, outline first and then its layers inward; its colors flicker. */
function drawComicStar(
  center: Point,
  seed: number,
  scale: number,
  elapsed: number,
  colorStep: number,
): void {
  const { radius, outline, layers, outlineColor } = effects.powerBurst;
  const turn = elapsed * burstTurnRate;
  fillJaggedStar(center, seed, radius * scale, turn, outlineColor, outline);
  for (const layer of layers) {
    fillJaggedStar(center, seed, radius * scale * layer.share, turn, layer.colors[colorStep % 2]);
  }
}

/**
 * A jagged star filled as triangles from the center, each spike its own length; `grow` pixels
 * wider all round, for an outline.
 */
function fillJaggedStar(
  center: Point,
  seed: number,
  size: number,
  turn: number,
  color: string,
  grow = 0,
): void {
  const { spikes, innerShare, spikeJitter } = effects.powerBurst;
  fillStar(center, spikes, size * innerShare + grow, turn, color, (spike) => {
    return size * (1 + (hashRandom(seed, spike + spikes) * 2 - 1) * spikeJitter) + grow;
  });
}

/** The whole screen flashes white as a power shot is hit; drawn in screen coordinates. */
export function drawFlash(): void {
  if (flashRemaining <= 0) {
    return;
  }
  fillScreen(colors.white, (effects.flash.alpha * flashRemaining) / effects.flash.duration);
}

/**
 * A hit with a shot ability (but a decoy: it hides among the two balls) blazes: its trail is
 * longer, brighter and striped in its colors.
 */
function blazeColors(): readonly string[] | null {
  const shotAbility = rallyState.lastShotAbility;
  if (!shotAbility || shotAbility === Ability.Decoy) {
    return null;
  }
  return shotAbilityColors[shotAbility] ?? null;
}

function trailDuration(): number {
  return blazeColors() ? effects.powerTrailDuration : effects.trailDuration;
}

/** An ordinary hit's trail is the ball's color, tinted by a strong spin. */
function plainTrailColor(): string {
  if (Math.abs(ball.spin) < ballLook.minSpin) {
    return colors.ball;
  }
  return ball.spin > 0 ? ballLook.topspinTrail : ballLook.backspinTrail;
}

/** Fading segments behind the ball, thinning toward the oldest; drawn just before the ball. */
export function drawTrail(): void {
  const now = matchState.time;
  const palette = blazeColors();
  for (let index = 1; index < trail.length; index++) {
    const from = trail[index - 1];
    if (isBehindGround(trail[index])) {
      break;
    }
    const freshness = 1 - (now - from.time) / trailDuration();
    const sprite = depthScale(from.y) > bigBallDepthScale ? ballSprites.big : ballSprites.small;
    // The sprite's outline is not part of the trail's width.
    const thickness = Math.max(1, Math.round((sprite.length - 2) * freshness));
    const shift = Math.floor(thickness / 2);
    const lift = Math.ceil(sprite.length / 2);
    const [fromX, fromY] = projectToScreen(from.x, from.y, from.z);
    const [toX, toY] = projectToScreen(trail[index].x, trail[index].y, trail[index].z);
    drawingContext.globalAlpha =
      (palette ? effects.powerTrailAlpha : effects.trailAlpha) * freshness;
    drawLine(
      [fromX - shift, fromY - lift - shift],
      [toX - shift, toY - lift - shift],
      palette ? palette[index % palette.length] : plainTrailColor(),
      thickness,
    );
  }
  drawingContext.globalAlpha = 1;
}
