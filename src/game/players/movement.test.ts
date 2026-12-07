import { describe, expect, it } from 'vitest';
import { inertia } from '../../config/players.js';
import { arrivalSpeed, steer, standStill, type Move, type TopSpeed } from './movement.js';

const step = 1 / 120;
const topSpeed: TopSpeed = { speedX: 5, speedY: 7 };

/** Steers toward `target` for `time` s; returns every velocity on the way. */
function run(from: Move, target: Move, time: number): Move[] {
  const path = [from];
  for (let elapsed = 0; elapsed < time - step / 2; elapsed += step) {
    path.push(steer(path[path.length - 1], target, topSpeed, step));
  }
  return path;
}

const last = (path: Move[]): Move => path[path.length - 1];

describe('steer', () => {
  it('reaches the top speed in the acceleration time, in any direction', () => {
    const across = run(standStill, { velocityX: 5, velocityY: 0 }, inertia.accelerationTime);
    const along = run(standStill, { velocityX: 0, velocityY: -7 }, inertia.accelerationTime);
    expect(across[Math.round(inertia.accelerationTime / 2 / step)].velocityX).toBeCloseTo(2.5);
    expect(last(across).velocityX).toBeCloseTo(5);
    expect(last(along).velocityY).toBeCloseTo(-7);
  });

  it('stops from the top speed in the braking time', () => {
    const path = run({ velocityX: 5, velocityY: 0 }, standStill, inertia.brakingTime + step);
    const stopIndex = Math.round(inertia.brakingTime / step);
    expect(path[stopIndex - 1].velocityX).toBeGreaterThan(0.1);
    expect(path[stopIndex].velocityX).toBeCloseTo(0);
    expect(last(path)).toEqual(standStill);
  });

  it('brakes, then speeds up the other way when turning back', () => {
    const time = inertia.brakingTime + inertia.accelerationTime;
    const path = run({ velocityX: 5, velocityY: 0 }, { velocityX: -5, velocityY: 0 }, time);
    const stopIndex = Math.round(inertia.brakingTime / step);
    expect(path[stopIndex].velocityX).toBeCloseTo(0, 1);
    expect(last(path).velocityX).toBeCloseTo(-5);
  });

  it('turns along an arc, not around a corner', () => {
    const path = run({ velocityX: 5, velocityY: 0 }, { velocityX: 0, velocityY: -7 }, 0.15);
    const middle = path[Math.round(path.length / 2)];
    expect(middle.velocityX).toBeGreaterThan(0);
    expect(middle.velocityY).toBeLessThan(0);
  });
});

describe('arrivalSpeed', () => {
  it('lets a player stop on the spot without passing it', () => {
    let x = 0;
    let velocity: Move = standStill;
    let farthest = 0;
    for (let elapsed = 0; elapsed < 2; elapsed += step) {
      const distance = 3 - x;
      const speed = Math.min(5, arrivalSpeed(Math.abs(distance), 5), Math.abs(distance) / step);
      const target = { velocityX: Math.sign(distance) * speed, velocityY: 0 };
      velocity = steer(velocity, target, { speedX: 5, speedY: 5 }, step);
      x += velocity.velocityX * step;
      farthest = Math.max(farthest, x);
    }
    expect(x).toBeCloseTo(3, 2);
    expect(farthest).toBeLessThan(3.05);
  });
});
