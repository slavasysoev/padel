// The particles of the effects: dots, sparkles, sparks, flames, puffs of smoke and rubble.
import { effects, ParticleLook, type Burst } from '../../config/render.js';
import { groundFarY } from '../../config/venue.js';
import { drawingContext } from '../../gfx/canvas.js';
import { drawCross, drawLine, drawRectangle } from '../../gfx/primitives.js';
import { depthScale, isBehindGround, projectToScreen } from '../../gfx/projection.js';
import type { Point, Position3D } from '../../utils/geometry.js';
import { fullTurn, itemAt, linearInterpolation } from '../../utils/math.js';
import { randomPick } from '../../utils/random.js';
import { drawPuff } from './glow.js';

type Particle = Position3D & {
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  gravity: number;
  /** Time left, s; the particle fades out as it runs down. */
  remaining: number;
  lifetime: number;
  colors: readonly string[];
  /** The color it was born with: for the looks that keep one. */
  color: string;
  look: ParticleLook;
};

/** How much a particle's speed, rise and lifetime may fall short of the burst's, as a share. */
export const spread = { speed: 0.5, rise: 0.5, lifetime: 0.3 };
/** A sparkle is a cross while younger than this share of its life, then a dot. */
const sparkleCrossLife = 0.5;
/** A spark's streak is as long as it flies in this time, s. */
const streakTime = 0.04;
/** The air slows smoke down: the share of its speed lost a second, as an exponent. */
const smokeDrag = 2;
/** A puff of smoke grows from the first radius to the second, pixels at the near back line. */
const smokeRadius = { young: 2, old: 7 };
const smokeAlpha = 0.5;
/** A flame is this wide while young, pixels at the near back line. */
const flameSize = 5;
/** Rubble stays solid until the last 1/this of its life. */
const debrisHold = 3;

const particles: Particle[] = [];

/** `pushX`, `pushY` — speed added to every particle, m/s. */
export function spawnBurst(burst: Burst, at: Position3D, pushX = 0, pushY = 0): void {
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
      colors: burst.colors,
      color: randomPick(burst.colors),
      look: burst.look,
    });
  }
}

/** `value` less a random part of up to `share` of it. */
export function varied(value: number, share: number): number {
  return value * (1 - share * Math.random());
}

export function updateParticles(step: number): void {
  let kept = 0;
  for (const particle of particles) {
    moveParticle(particle, step);
    if (particle.remaining > 0) {
      particles[kept++] = particle;
    }
  }
  particles.length = kept;
}

function moveParticle(particle: Particle, step: number): void {
  particle.remaining -= step;
  particle.velocityZ -= particle.gravity * step;
  if (particle.look === ParticleLook.Smoke) {
    const speedShare = Math.exp(-smokeDrag * step);
    particle.velocityX *= speedShare;
    particle.velocityY *= speedShare;
  }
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

/** Sparks, flames and sparkles shine by their own light. */
function isShining({ look }: Particle): boolean {
  return (
    look === ParticleLook.Spark || look === ParticleLook.Flame || look === ParticleLook.Sparkle
  );
}

/** The particles the light of the place falls on. */
export function drawLitParticles(): void {
  drawParticlesThat(false);
}

/** The ones the night does not dim: drawn after the light. */
export function drawShiningParticles(): void {
  drawParticlesThat(true);
}

function drawParticlesThat(areShining: boolean): void {
  for (const particle of particles) {
    if (isShining(particle) === areShining && !isBehindGround(particle)) {
      drawParticle(particle);
    }
  }
  drawingContext.globalAlpha = 1;
}

/** The color for the particle's age: the first while young. */
function agedColor({ colors, remaining, lifetime }: Particle): string {
  return itemAt(colors, 1 - remaining / lifetime);
}

function drawParticle(particle: Particle): void {
  const [x, y] = projectToScreen(particle.x, particle.y, particle.z);
  const life = particle.remaining / particle.lifetime;
  const scale = depthScale(particle.y);
  const size = scale > effects.bigParticleDepthScale ? 2 : 1;
  const { look, color } = particle;
  drawingContext.globalAlpha = life;
  if (look === ParticleLook.Spark) {
    drawSpark(particle, [x, y], life);
  } else if (look === ParticleLook.Flame) {
    drawFlame(particle, [x, y], Math.max(1, Math.round(flameSize * scale * life)), life);
  } else if (look === ParticleLook.Smoke) {
    const radius = linearInterpolation(smokeRadius.young, smokeRadius.old, 1 - life);
    drawPuff(x, y, radius * scale, agedColor(particle), smokeAlpha * life);
  } else if (look === ParticleLook.Debris) {
    drawingContext.globalAlpha = Math.min(1, life * debrisHold);
    drawRectangle(x, y, size + 1, size, color);
  } else if (look === ParticleLook.Sparkle && life > sparkleCrossLife) {
    drawCross(x, y, color);
  } else {
    drawRectangle(x, y, size, size, color);
  }
}

/** A streak along the way it flies. */
function drawSpark(particle: Particle, head: Point, life: number): void {
  drawingContext.globalAlpha = Math.min(1, life * 2);
  const tail = projectToScreen(
    particle.x - particle.velocityX * streakTime,
    particle.y - particle.velocityY * streakTime,
    particle.z - particle.velocityZ * streakTime,
  );
  drawLine(tail, head, agedColor(particle));
}

/** A round tongue of fire: a cross of two bars, the corners left out. */
function drawFlame(particle: Particle, [x, y]: Point, width: number, life: number): void {
  drawingContext.globalAlpha = Math.min(1, life * 2);
  const half = Math.floor(width / 2);
  const narrow = Math.max(1, width - 2);
  const color = agedColor(particle);
  drawRectangle(x - half, y - half + 1, width, narrow, color);
  drawRectangle(x - half + 1, y - half, narrow, width, color);
}
