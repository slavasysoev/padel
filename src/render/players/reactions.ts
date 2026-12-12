// How the players' reactions to a point look, and what they do between points.
import type { FreeArm, Stance, SwingPose } from '../../gfx/character/types.js';
import { rituals } from '../../config/render.js';
import { fullTurn } from '../../utils/math.js';

/**
 * A pose of a reaction. With a `rate` the arms go between `swing` and `swingTo` that many times a
 * second, or, `isOnce`, from one to the other once, in a `rate`th of a second.
 */
export type Gesture = {
  swing: SwingPose;
  swingTo: SwingPose;
  stance: Stance;
  freeArm: FreeArm;
  rate: number;
  isOnce: boolean;
  lean: number;
  facesCamera: boolean;
  hasHops: boolean;
  isLying: boolean;
};

/** How far the arms are from `swing` to `swingTo`, 0..1, `elapsed` s into the gesture. */
export function gestureBlendOf({ rate, isOnce }: Gesture, elapsed: number): number {
  if (isOnce) {
    return Math.min(1, elapsed * rate);
  }
  return rate === 0 ? 0 : (1 + Math.sin(fullTurn * rate * elapsed)) / 2;
}

export const Ritual = {
  Wipe: 'wipe',
  Cap: 'cap',
  Racket: 'racket',
  Bounce: 'bounce',
} as const;
export type Ritual = (typeof Ritual)[keyof typeof Ritual];
const ritualOrder = Object.values(Ritual);

/** What the player at `playerIndex` does at `time` waiting: each in turn, now and then; null — nothing. */
export function ritualOf(time: number, playerIndex: number): Ritual | null {
  const turn = time + playerIndex * rituals.stagger;
  if (turn % rituals.period >= rituals.time) {
    return null;
  }
  // Each player starts from another one.
  return ritualOrder[(Math.floor(turn / rituals.period) + playerIndex) % ritualOrder.length];
}
