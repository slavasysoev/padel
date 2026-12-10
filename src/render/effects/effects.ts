// Short-lived effects in the world: sparks of a hit and of partners knocking together, glints
// off the glass, dust of bounces, steps and landings, and the ball's trail; the power shot's
// blaze and flash, and the stomp's shockwave; the sparks, auras and trails of the other
// abilities. They run on the game time, so they freeze on pause.
import { courtLength, courtWidth } from '../../config/court.js';
import {
  abilityColors,
  ballLook,
  bigBallDepthScale,
  colors,
  effects,
  type BallTrail,
  ParticleLook,
} from '../../config/render.js';
import { drawingContext } from '../../gfx/canvas.js';
import { footDownFrames } from '../../gfx/character/types.js';
import { drawFloorRing, drawLine, fillScreen } from '../../gfx/primitives.js';
import {
  depthScale,
  floorEllipseAt,
  isBehindGround,
  projectToScreen,
} from '../../gfx/projection.js';
import { ballSprites } from '../../gfx/sprites.js';
import { ball, displayState, matchState, rallyState } from '../../game/state.js';
import { alongWall, isBackWall, paneAt, type GlassPane } from '../../game/ball/glass.js';
import { speedOf } from '../../game/geometry.js';
import { jumpOf } from '../../game/shots/shots.js';
import { Ability, ImpactKind, Phase, type Impact, type Player } from '../../game/types.js';
import type { Position, Position3D } from '../../utils/geometry.js';
import { itemAt, linearInterpolation } from '../../utils/math.js';
import {
  addCast,
  addFloorFlash,
  addHitFlash,
  addScorch,
  addStompCracks,
  drawAbilityFlashes,
  drawAbilityLights,
  updateAbilityBlasts,
} from './abilityBlasts.js';
import { drawShieldLights, rippleShield } from './abilityEffects.js';
import { drawFlare, drawFloorGlow, drawGlow, drawWave } from './glow.js';
import { drawShiningParticles, spawnBurst, spread, updateParticles, varied } from './particles.js';
import { strideFrameOf } from '../players/figure.js';

/**
 * A power shot's burst, or a stomp's shockwave; `elapsed` since it began, s; `seed` shapes
 * the burst.
 */
type Blast = Position3D & { kind: ImpactKind; elapsed: number; seed: number };

/** Embers of an armed power shot rise from up to this height, m: the whole body. */
const auraHeight = 1.7;
/** Points along a shockwave ring. */
const ringPoints = 56;
/** The bent air of a shockwave is a ring this wide, pixels. */
const waveWidth = 12;
/** The glow around a ball hit with a shot ability, and around a player with one armed. */
const ballLight = { radius: 12, alpha: 0.7, floorRadius: 1.3, floorAlpha: 0.35 };
const auraLight = { radius: 0.9, alpha: 0.3 };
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
const blasts: Blast[] = [];
/** Time left of the flash of a power shot, s, and its frames still to be stark. */
let flashRemaining = 0;
let impactFramesRemaining = 0;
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
  updateParticles(step);
  let kept = 0;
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
  // All along the way the ball went since the last frame.
  const isTrailOn = matchState.phase === trailPhase && trail.length > 0;
  const from = isTrailOn ? trail[trail.length - 1] : ball;
  for (const { burst, rate, sway = 0 } of trails) {
    const due = Math.floor(rate * (1 + rallyState.lastRage) * step + Math.random());
    for (let index = 0; index < due; index++) {
      const along = Math.random();
      const at = {
        x: linearInterpolation(from.x, ball.x, along),
        y: linearInterpolation(from.y, ball.y, along),
        z: linearInterpolation(from.z, ball.z, along),
      };
      spawnBurst(burst, at, Math.sin(matchState.time * effects.swayRate) * sway);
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
      const look = player.berserkRemaining > 0 ? ParticleLook.Flame : ParticleLook.Sparkle;
      spawnBurst({ ...effects.powerAura, colors: auraColors, look }, auraPoint(player));
    }
  }
  if (player.slowRemaining > 0 && isSpawnDue(effects.frostRate, step)) {
    spawnBurst(effects.frost, {
      x: player.x + (Math.random() - 1 / 2) * frostSpread,
      y: player.y,
      z: Math.random() * effects.frostHeight,
    });
  }
  if (player.slowRemaining > 0 && isSpawnDue(effects.mistRate, step)) {
    spawnBurst(effects.mist, { x: player.x, y: player.y, z: 0 });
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
    spawnBurst(effects.fireBounce, impact);
    spawnBurst(effects.fireSmoke, impact);
    addScorch(impact);
  }
  if (!isFirstBounceOfAbility) {
    return;
  }
  isFirstBounceOfAbility = false;
  if (shotAbility === Ability.CurveShot) {
    const push = Math.sign(ball.velocityX) * effects.curveKickPush;
    spawnBurst(effects.curveKick, impact, push);
    addFloorFlash(shotAbility, impact);
  } else if (shotAbility === Ability.HeavyShot) {
    spawnBurst(effects.heavyDrop, impact);
    addFloorFlash(shotAbility, impact);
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
    addFloorFlash(Ability.Decoy, impact);
  }
  if (impact.kind === ImpactKind.Floor) {
    spawnShotAbilityBounce(impact);
  }
  if (impact.kind === ImpactKind.AbilityShot) {
    isFirstBounceOfAbility = true;
    if (rallyState.lastShotAbility) {
      addHitFlash(rallyState.lastShotAbility, impact, rallyState.lastRage);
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
  if (impact.kind === ImpactKind.ShieldSave) {
    rippleShield(impact);
  }
  if (impact.kind === ImpactKind.Stomp) {
    spawnBurst(effects.stompDust, impact);
    addStompCracks(impact);
  }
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
    impactFramesRemaining = effects.flash.impactFrames;
  }
}

/** An ability is used at `at`: its ring and flash, and a burst of sparks around the chest. */
function spawnCast(ability: Ability, at: Impact): void {
  addCast(ability, at);
  spawnBurst(effects.cast[ability].burst, {
    x: at.x,
    y: at.y,
    z: effects.abilityFlash.chestHeight,
  });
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

/**
 * The stomps' shockwaves: the floor bending and a ring growing and fading; drawn under the
 * players.
 */
export function drawShockwaves(): void {
  const { radius, colors: ringColors, strength } = effects.shockwave;
  for (const blast of blasts) {
    if (blast.kind !== ImpactKind.Stomp) {
      continue;
    }
    const progress = blastProgress(blast);
    const ringRadius = radius * Math.sqrt(progress);
    const { x, y, radiusX, radiusY } = floorEllipseAt(blast, ringRadius);
    drawWave(x, y, radiusX, radiusY, waveWidth, strength * (1 - progress));
    drawingContext.globalAlpha = 1 - progress;
    drawFloorRing(blast.x, blast.y, ringRadius, ringPoints, ringColors, 2);
  }
  drawingContext.globalAlpha = 1;
}

/** What shines by itself, drawn above the light of the place: the night does not dim it. */
export function drawEffectsAboveLight(): void {
  drawAuraLights();
  drawAbilityLights();
  drawShieldLights();
  drawShiningParticles();
  drawBallLight();
  drawPowerBursts();
  drawAbilityFlashes();
}

/** The players with a shot armed, in a rage or with long arms light up the floor around them. */
function drawAuraLights(): void {
  for (const player of matchState.players) {
    const auraColors = auraColorsOf(player);
    if (auraColors) {
      drawFloorGlow(player, auraLight.radius, itemAt(auraColors, 1 / 2), auraLight.alpha);
    }
  }
}

function drawBallLight(): void {
  const palette = blazeColors();
  if (!palette || !isBallInFlight() || isBehindGround(ball)) {
    return;
  }
  const color = itemAt(palette, 1 / 2);
  const [x, y] = projectToScreen(ball.x, ball.y, ball.z);
  drawFloorGlow(ball, ballLight.floorRadius, color, ballLight.floorAlpha);
  drawGlow(x, y - 2, ballLight.radius * depthScale(ball.y), color, ballLight.alpha);
}

/** The power shots' blaze: glow, rays and the air bent in a ring around them. */
function drawPowerBursts(): void {
  const { duration, glow, rays, rayLength, wave, colors: burstColors } = effects.powerBurst;
  for (const blast of blasts) {
    if (blast.kind !== ImpactKind.PowerShot) {
      continue;
    }
    const progress = blastProgress(blast);
    const [x, y] = projectToScreen(blast.x, blast.y, blast.z);
    const waveRadius = wave.radius * Math.sqrt(progress);
    drawWave(x, y, waveRadius, waveRadius, waveWidth, wave.strength * (1 - progress));
    drawFlare(Math.round(x), Math.round(y), {
      radius: glow * (1 + progress),
      rays,
      rayLength: rayLength * (1 + progress),
      turn: progress * duration,
      seed: blast.seed,
      colors: [burstColors[0], itemAt(burstColors, 1 / 2), burstColors[2]],
      alpha: 1 - progress,
    });
  }
}

/**
 * The screen flashes as a power shot is hit, stark black and white for the first frames; drawn in
 * screen coordinates.
 */
export function drawFlash(): void {
  if (flashRemaining <= 0) {
    return;
  }
  const { alpha, duration, color } = effects.flash;
  // Counted in frames: the hit stop holds the game time.
  if (impactFramesRemaining > 0) {
    impactFramesRemaining--;
    drawingContext.save();
    drawingContext.setTransform(1, 0, 0, 1, 0, 0);
    drawingContext.filter = 'grayscale(1) contrast(3)';
    drawingContext.drawImage(drawingContext.canvas, 0, 0);
    drawingContext.restore();
  }
  fillScreen(color, (alpha * flashRemaining) / duration);
}

/**
 * A hit with a shot ability (but a decoy: it hides among the two balls) blazes: its trail is
 * longer, brighter and running through its colors as it ages.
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
    const color = palette ? itemAt(palette, 1 - freshness) : plainTrailColor();
    drawLine(
      [fromX - shift, fromY - lift - shift],
      [toX - shift, toY - lift - shift],
      color,
      thickness,
    );
  }
  drawingContext.globalAlpha = 1;
}
