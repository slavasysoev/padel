// How the players' reactions to a point look, and what they do between points.
import { FreeArm, Stance, SwingPose } from '../../gfx/character/types.js';
import { rituals } from '../../config/render.js';
import type { Reaction } from '../../game/players/reactions.js';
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

function gesture(swing: SwingPose, look: Partial<Gesture> = {}): Gesture {
  return {
    swing,
    swingTo: swing,
    stance: Stance.Stand,
    freeArm: FreeArm.Hang,
    rate: 0,
    isOnce: false,
    lean: 0,
    facesCamera: false,
    hasHops: false,
    isLying: false,
    ...look,
  };
}

export const gestures: Record<Reaction, Gesture> = {
  raise: gesture(SwingPose.Raise, { freeArm: FreeArm.Up, hasHops: true }),
  cheer: gesture(SwingPose.Cheer, { hasHops: true }),
  fistPump: gesture(SwingPose.FistLow, {
    swingTo: SwingPose.FistHigh,
    stance: Stance.Crouch,
    rate: 3,
  }),
  chestThump: gesture(SwingPose.ChestOut, {
    swingTo: SwingPose.Chest,
    rate: 3,
    facesCamera: true,
  }),
  pointAtPartner: gesture(SwingPose.Point),
  bow: gesture(SwingPose.Shrug, { stance: Stance.Crouch, lean: 1, facesCamera: true }),
  kneeSlide: gesture(SwingPose.Cheer, { stance: Stance.Kneel, lean: -1 }),
  despair: gesture(SwingPose.Despair),
  shrug: gesture(SwingPose.Shrug),
  facepalm: gesture(SwingPose.Droop, {
    swingTo: SwingPose.Facepalm,
    rate: 4,
    isOnce: true,
    facesCamera: true,
  }),
  racketSlam: gesture(SwingPose.OverBack, {
    swingTo: SwingPose.Slam,
    stance: Stance.Crouch,
    rate: 3,
    isOnce: true,
    facesCamera: true,
  }),
  handsOnHips: gesture(SwingPose.Hips, { facesCamera: true }),
  handsOnKnees: gesture(SwingPose.Knees, {
    swingTo: SwingPose.KneesDeep,
    stance: Stance.Crouch,
    rate: 1.5,
    lean: 1,
  }),
  kneel: gesture(SwingPose.Despair, { stance: Stance.Kneel, facesCamera: true }),
  sit: gesture(SwingPose.Slump, { stance: Stance.Floor, lean: -1, facesCamera: true }),
  lieDown: gesture(SwingPose.Sprawl, { facesCamera: true, isLying: true }),
  console: gesture(SwingPose.Pat, { swingTo: SwingPose.PatDown, rate: 3 }),
  argue: gesture(SwingPose.ArgueOut, { swingTo: SwingPose.ArgueLine, rate: 1.5 }),
  helpUp: gesture(SwingPose.HelpDown, { stance: Stance.Crouch, lean: 1 }),
  chestBump: gesture(SwingPose.ChestBump, { hasHops: true }),
  hug: gesture(SwingPose.Hug),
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
