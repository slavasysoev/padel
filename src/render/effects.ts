// Short-lived effects in the world: sparks of a hit, glints off the glass, dust of bounces, steps
// and landings, and the ball's trail. They run on the game time, so they freeze on pause.
import { courtLength, courtWidth } from '../config/court.js';
import { bigBallDepthScale, colors, effects, type Burst } from '../config/render.js';
import { drawingContext } from '../gfx/canvas.js';
import { drawLine, drawRectangle } from '../gfx/primitives.js';
import { depthScale, projectToScreen } from '../gfx/projection.js';
import { ballSprites } from '../gfx/sprites.js';
import { ball, displayState, matchState } from '../game/state.js';
import { ImpactKind, Phase, SwingStyle, type Impact, type Player } from '../game/types.js';
import { walkFrameOf } from './scene.js';

type WorldPoint = { x: number; y: number; z: number };

type Particle = WorldPoint & {
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  gravity: number;
  /** Time left, s; the particle fades out as it runs down. */
  remaining: number;
  lifetime: number;
  color: string;
};

/** Walk animation frames where a foot comes down. */
const footDownFrames = [0, 2];
/** How much a particle's speed, rise and lifetime may fall short of the burst's, as a share. */
const spread = { speed: 0.5, rise: 0.5, lifetime: 0.3 };

const particles: Particle[] = [];
/** Recent ball positions with the game time they were taken at, oldest first. */
const trail: (WorldPoint & { time: number })[] = [];
let trailPhase: Phase = Phase.Serve;
const walkFrameByPlayer = new WeakMap<Player, number>();
const smashingPlayers = new WeakSet<Player>();

/** Spawns the effects of this frame and moves them by `step` of game time. */
export function updateEffects(step: number): void {
  for (const impact of displayState.impacts) {
    spawnImpact(impact);
  }
  for (const player of matchState.players) {
    spawnPlayerDust(player);
  }
  let kept = 0;
  for (const particle of particles) {
    moveParticle(particle, step);
    if (particle.remaining > 0) {
      particles[kept++] = particle;
    }
  }
  particles.length = kept;
  recordTrail(matchState.time);
}

function spawnImpact(impact: Impact): void {
  if (impact.kind !== ImpactKind.Wall) {
    spawnBurst(effects[impact.kind], impact);
    return;
  }
  const away = awayFromWall(impact);
  spawnBurst(effects.wall, impact, away.x * effects.wallPush, away.y * effects.wallPush);
}

/** Direction into the court from the wall nearest to the point. */
function awayFromWall(point: WorldPoint): { x: number; y: number } {
  const walls = [
    { distance: point.x, x: 1, y: 0 },
    { distance: courtWidth - point.x, x: -1, y: 0 },
    { distance: point.y, x: 0, y: 1 },
    { distance: courtLength - point.y, x: 0, y: -1 },
  ];
  return walls.reduce((nearest, wall) => (wall.distance < nearest.distance ? wall : nearest));
}

/** Dust as a running foot comes down and as a smash lands. */
function spawnPlayerDust(player: Player): void {
  const at = { x: player.x, y: player.y, z: 0 };
  const walkFrame = player.isMoving ? walkFrameOf(player) : -1;
  if (walkFrame !== walkFrameByPlayer.get(player) && footDownFrames.includes(walkFrame)) {
    spawnBurst(effects.step, at);
  }
  walkFrameByPlayer.set(player, walkFrame);

  const isSmashing = player.swingRemaining > 0 && player.swingStyle === SwingStyle.Smash;
  if (smashingPlayers.has(player) && !isSmashing) {
    spawnBurst(effects.landing, at);
  }
  if (isSmashing) {
    smashingPlayers.add(player);
  } else {
    smashingPlayers.delete(player);
  }
}

/** `pushX`, `pushY` — speed added to every particle, m/s. */
function spawnBurst(burst: Burst, at: WorldPoint, pushX = 0, pushY = 0): void {
  for (let index = 0; index < burst.count; index++) {
    const angle = Math.random() * 2 * Math.PI;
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
  if (particle.z < 0) {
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
  const isInFlight =
    matchState.phase === Phase.Rally ||
    matchState.phase === Phase.PointOver ||
    matchState.phase === Phase.Replay;
  if (isInFlight && (trail.length === 0 || trail[trail.length - 1].time !== now)) {
    trail.push({ x: ball.x, y: ball.y, z: ball.z, time: now });
  }
  while (trail.length > 0 && now - trail[0].time > effects.trailDuration) {
    trail.shift();
  }
}

export function drawParticles(): void {
  for (const particle of particles) {
    const [x, y] = projectToScreen(particle.x, particle.y, particle.z);
    const size = depthScale(particle.y) > effects.bigParticleDepthScale ? 2 : 1;
    drawingContext.globalAlpha = particle.remaining / particle.lifetime;
    drawRectangle(x, y, size, size, particle.color);
    drawingContext.globalAlpha = 1;
  }
}

/** Fading segments behind the ball, thinning toward the oldest; drawn just before the ball. */
export function drawTrail(): void {
  const now = matchState.time;
  for (let index = 1; index < trail.length; index++) {
    const from = trail[index - 1];
    const freshness = 1 - (now - from.time) / effects.trailDuration;
    const sprite = depthScale(from.y) > bigBallDepthScale ? ballSprites.big : ballSprites.small;
    // The sprite's outline is not part of the trail's width.
    const thickness = Math.max(1, Math.round((sprite.length - 2) * freshness));
    const shift = Math.floor(thickness / 2);
    const lift = Math.ceil(sprite.length / 2);
    const [fromX, fromY] = projectToScreen(from.x, from.y, from.z);
    const [toX, toY] = projectToScreen(trail[index].x, trail[index].y, trail[index].z);
    drawingContext.globalAlpha = effects.trailAlpha * freshness;
    drawLine(
      [fromX - shift, fromY - lift - shift],
      [toX - shift, toY - lift - shift],
      colors.ball,
      thickness,
    );
  }
  drawingContext.globalAlpha = 1;
}
