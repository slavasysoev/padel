import {
  type Vector,
  headingAngle,
  point,
  turned,
  add,
  mix,
  normalized,
  scaled,
  subtract,
  dot,
} from './vector.js';
import { body } from './proportions.js';
import {
  Stance,
  Stride,
  headingSteps,
  type CharacterPose,
  strideCycle,
  quarterTurn,
  FreeArm,
  SwingPose,
} from './types.js';
import {
  modulo,
  clamp,
  degreesToRadians,
  linearInterpolation,
  fullTurn,
} from '../../utils/math.js';
import { type Fall, fallLook } from './fall.js';
import { handPoses } from './handPoses.js';

/** Two bones: from the root (hip, shoulder) through the joint (knee, elbow) to the end. */
export type Limb = { root: Vector; joint: Vector; end: Vector };

/** Left, then right. */
export const sides = [-1, 1];
/** The hips turn this share of the shoulders' turn in a stroke. */
const hipTurnShare = 0.5;
/** How far the shoulders and the head lean, sprite units. */
export const leanShift = { shoulders: 3, head: 3.5 };
/** Which way the knees and the elbows bend, for the side 1. */
const kneePole: Vector = { x: 0.15, y: 0, z: 1 };
const elbowPole: Vector = { x: 0.6, y: -0.6, z: -0.6 };
const pumpingElbowPole: Vector = { x: 0, y: -0.3, z: -1 };
/** A limb never folds flat: its root and end stay at least this much farther apart. */
const limbMinGap = 0.01;

/** Sitting, the hips are this high above the floor under the feet: a shin and the ankle. */
export const seatHeight = body.ankleHeight + body.shin;
/** Sitting, the hips move forward so that the thighs stick out from under the belly. */
const sittingHipsForward = 1.5;

/**
 * Knees bent: the hips drop by `drop` and move `hipsForward`, the feet spread apart by `spread`
 * and both move `reach` forward; in a lunge the foot opposite the racket steps forward by `step`.
 * The foot on the racket's side is off the floor by `raise`.
 */
type StanceShape = {
  drop: number;
  hipsForward: number;
  spread: number;
  reach: number;
  step: number;
  raise?: number;
};
const stances: Record<Stance, StanceShape> = {
  stand: { drop: 0, hipsForward: 0, spread: 0, reach: 0, step: 0 },
  crouch: { drop: 2, hipsForward: 0, spread: 1.5, reach: 0, step: 0 },
  lunge: { drop: 2, hipsForward: 0, spread: 1, reach: 0, step: 3.5 },
  deepCrouch: { drop: 4.5, hipsForward: 0, spread: 3, reach: 0, step: 0 },
  deepLunge: { drop: 4.5, hipsForward: 0, spread: 1.5, reach: 0, step: 5 },
  sit: {
    drop: body.hipHeight - seatHeight,
    hipsForward: sittingHipsForward,
    spread: 0.5,
    reach: sittingHipsForward + body.thigh,
    step: 0,
  },
  // The knees on the floor, the shins behind.
  kneel: { drop: 6.5, hipsForward: 0, spread: 0.5, reach: -4, step: 0 },
  // Sitting on the floor, the legs ahead with the knees up.
  floor: { drop: 8, hipsForward: 0, spread: 1, reach: 7, step: 0 },
  // The knee drawn up to stamp.
  kneeUp: { drop: 1, hipsForward: 0, spread: 1, reach: 0, step: 0, raise: 6 },
  // The legs wide apart, the ball between them.
  straddle: { drop: 2.5, hipsForward: 0, spread: 4, reach: 0, step: 0 },
  // The hips on the floor, the legs stretched out flat behind, or ahead.
  legsBack: { drop: 8, hipsForward: -4, spread: 1.5, reach: -13, step: 0 },
  legsAhead: { drop: 8, hipsForward: 4, spread: 1.5, reach: 13, step: 0 },
  // Down on the haunches.
  squat: { drop: 6.5, hipsForward: 0, spread: 3, reach: 1, step: 0 },
};
/**
 * Each foot is on the floor for `stance` of the cycle, pushing back from `reach` in front of the
 * hip to `reach` behind it, then swings forward lifted up to `lift`; the body drops by `bob`
 * over the bent leg. Stepping backward the steps are `backwardReach` as long.
 */
const strides: Record<
  SteppingStride,
  { stance: number; reach: number; lift: number; bob: number }
> = {
  walk: { stance: 0.6, reach: 3, lift: 1.5, bob: 0.5 },
  run: { stance: 0.4, reach: 4.5, lift: 3.5, bob: 1 },
};
type SteppingStride = Exclude<Stride, typeof Stride.Skid>;
const backwardReach = 0.65;
/** Skidding, one foot is `lead` out the way the body goes, the other `trail` behind, the body `drop` lower. */
const skid = { lead: 6.5, trail: 1.5, drop: 3, sideways: 0.1 };
/** The middle of a foot's time on the floor, as shares of it: the body is low over the bent leg. */
const midStance = { center: 0.5, halfLength: 0.25 };
/** A shuffle opens the feet `spread` each way, the body dropping by `drop`, and closes them with a hop of `hop`. */
const shuffle = { spread: 2.5, drop: 1, hop: 1.5 };
/**
 * The free arm running: the hand `drop` below the shoulder and `inward` of it, swinging `swing`
 * forward and back, rising by `rise` as it comes forward.
 */
const runningArm = { drop: 6.5, inward: 1, swing: 3.5, rise: 2 };
/** The free arm hanging, and raised high, for the side −1: the hand's offset from the shoulder. */
const hangingHand: Vector = { x: -0.5, y: -10, z: 0.5 };
/** The free hand stretched out to its side, across the body, and out for balance in a skid. */
const asideHand: Vector = { x: -9, y: 0, z: 5 };
const acrossHand: Vector = { x: 8, y: -1, z: 7 };
const skiddingHand: Vector = { x: -8, y: -2, z: 3 };
export const raisedFist = { offset: { x: -1.5, y: 10.5, z: 1 }, size: 2.5 };
/** In the ready position the free hand holds the racket's throat, this far up from the hand. */
const throatReach = 3;

/** The head turns after something this far to either side of the body at most, headings. */
const maxHeadTurn = 3;

/**
 * The `headYaw` of a body at `heading` looking at what is (deltaX, deltaY) away across the court
 * (x to the screen's right, y toward the camera): in steps of a heading, so that the sprites repeat.
 */
export function headYawToward(heading: number, deltaX: number, deltaY: number): number {
  const toward = Math.round(Math.atan2(deltaX, -deltaY) / headingAngle(1));
  const halfTurn = headingSteps / 2;
  const turn = modulo(toward - heading + halfTurn, headingSteps);
  return headingAngle(clamp(turn - halfTurn, -maxHeadTurn, maxHeadTurn));
}

/** The body's joints for a pose, in body space. */
export type Skeleton = {
  /** Left, then right: hip, knee, ankle. */
  legs: Limb[];
  /** The free left arm, then the racket arm: shoulder, elbow, hand. */
  arms: Limb[];
  heldDirection: Vector;
  racketFace: Vector;
  /** How far the hips and the shoulders turn beyond the heading, radians. */
  hipTurn: number;
  shoulderTurn: number;
  /** How far the body drops, and its upper part leans forward, sprite units. */
  drop: number;
  lean: number;
  /** The body's fall: every joint is already placed by it; the rest of the body is placed by it when drawn. */
  fall: Fall;
};

export function skeletonOf(pose: CharacterPose, girth: number, fall: Fall): Skeleton {
  const { ankles, drop } = feetOf(pose, fall);
  const from = handPoses[pose.swing];
  const to = handPoses[pose.swingTo];
  const fraction = pose.swingBlend;
  const shoulderTurn = degreesToRadians(linearInterpolation(from.twist, to.twist, fraction));
  const hipTurn = shoulderTurn * hipTurnShare;
  // A falling body doesn't lean: it falls.
  const lean = fall.isFallen ? 0 : pose.lean * leanShift.shoulders;
  const placedLimb = (limb: Limb): Limb => ({
    root: fall.place(limb.root),
    joint: fall.place(limb.joint),
    end: fall.place(limb.end),
  });
  const lowered = (vector: Vector): Vector => point(vector.x, vector.y - drop, vector.z);

  const legs = sides.map((side, index) => {
    const hipsForward = stances[pose.stance].hipsForward;
    const hip = turned(
      point(side * body.hipHalfWidth, body.hipHeight - drop, hipsForward),
      hipTurn,
    );
    const pole = sided(kneePole, side);
    if (fall.isFallen && fall.tumble.isGrounded) {
      // The trunk goes over at the hips; the feet go from where they stand to where they lie.
      const standing = standingAnkles(stances[pose.stance])[index];
      const ankle = mix(standing, fall.place(ankles[index]), fall.tumble.share);
      return bentLimb(fall.place(hip), ankle, body.thigh, body.shin, fall.rotate(pole));
    }
    return placedLimb(bentLimb(hip, ankles[index], body.thigh, body.shin, pole));
  });

  const shoulderCenter = point(0, body.shoulderHeight - drop, lean);
  const shoulders = sides.map((side) =>
    add(shoulderCenter, turned(point(side * body.shoulderHalfWidth * girth, 0, 0), shoulderTurn)),
  );
  const racketHand = lowered(mix(from.hand, to.hand, fraction));
  const heldDirection = normalized(
    mix(normalized(from.heldDirection), normalized(to.heldDirection), fraction),
  );
  const resting = restingFreeHand(pose, shoulders[0], racketHand, heldDirection);
  let freeHand = resting;
  if (from.freeHand || to.freeHand) {
    freeHand = mix(
      from.freeHand ? lowered(from.freeHand) : resting,
      to.freeHand ? lowered(to.freeHand) : resting,
      fraction,
    );
  }
  if (fall.tumble.brace > 0) {
    // Down in the body's own frame, which the fall has turned.
    const reach = Math.min(fallLook.braceReach, fall.place(shoulders[0]).y - fallLook.palmHeight);
    const floor = add(shoulders[0], scaled(fall.unrotate(point(0, -1, 0)), reach));
    freeHand = mix(freeHand, floor, fall.tumble.brace);
  }
  const freeElbowPole = isPumping(pose) ? pumpingElbowPole : sided(elbowPole, -1);
  const armScale = pose.armScale ?? 1;
  // Longer arms put the hands as much farther from the shoulders.
  const arm = (shoulder: Vector, hand: Vector, pole: Vector): Limb =>
    bentLimb(
      shoulder,
      mix(shoulder, hand, armScale),
      body.upperArm * armScale,
      body.forearm * armScale,
      pole,
    );
  const arms = [
    arm(shoulders[0], freeHand, freeElbowPole),
    arm(shoulders[1], racketHand, sided(elbowPole, 1)),
  ].map(placedLimb);
  return {
    legs,
    arms,
    heldDirection: fall.rotate(heldDirection),
    racketFace: fall.rotate(normalized(mix(normalized(from.face), normalized(to.face), fraction))),
    hipTurn,
    shoulderTurn,
    drop,
    lean,
    fall,
  };
}

/** A direction given for the side 1, mirrored for the side −1. */
function sided(vector: Vector, side: number): Vector {
  return point(vector.x * side, vector.y, vector.z);
}

/**
 * Two bones, `upper` and `lower` long, from `root` reaching for `target`: the joint between them
 * bends toward `pole`. A target out of reach is reached for with the limb straight.
 */
function bentLimb(root: Vector, target: Vector, upper: number, lower: number, pole: Vector): Limb {
  const toTarget = subtract(target, root);
  const direction = normalized(toTarget);
  const length = Math.hypot(toTarget.x, toTarget.y, toTarget.z);
  const distance = clamp(length, Math.abs(upper - lower) + limbMinGap, upper + lower);
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const aside = Math.sqrt(Math.max(0, upper * upper - along * along));
  const bendWay = normalized(subtract(pole, scaled(direction, dot(pole, direction))));
  return {
    root,
    joint: add(root, add(scaled(direction, along), scaled(bendWay, aside))),
    end: add(root, scaled(direction, distance)),
  };
}

function standingAnkles(stance: StanceShape): Vector[] {
  return sides.map((side) =>
    point(
      side * (body.hipHalfWidth + stance.spread),
      body.ankleHeight + (side > 0 ? (stance.raise ?? 0) : 0),
      (side < 0 ? stance.step : 0) + stance.reach,
    ),
  );
}

/** Where the ankles are, and how far the body drops: the stance, plus the stride's bob or hop. */
function feetOf(pose: CharacterPose, fall: Fall): { ankles: Vector[]; drop: number } {
  const stance = stances[pose.stance];
  if (fall.isFallen) {
    // The knees bend and the feet come up behind the falling body.
    const ankles = standingAnkles(stances.stand).map((ankle, index) =>
      add(ankle, scaled(fallLook.tuck[index], fall.tumble.kick)),
    );
    return { ankles, drop: stance.drop * (1 - fall.tumble.share) };
  }
  const standing = standingAnkles(stance);
  if (pose.strideFrame === null) {
    return { ankles: standing, drop: stance.drop };
  }
  if (pose.stride === Stride.Skid) {
    const angle = headingAngle(pose.stepHeading);
    const way = point(Math.sin(angle), 0, Math.cos(angle));
    // The foot on the side the body goes to leads; straight on, the one opposite the racket.
    const leading = way.x > skid.sideways ? 1 : 0;
    const ankles = standing.map((ankle, index) =>
      add(ankle, scaled(way, index === leading ? skid.lead : -skid.trail)),
    );
    return { ankles, drop: stance.drop + skid.drop };
  }
  const { stride: steps } = pose;
  const phase = pose.strideFrame / strideCycle.frames;
  if (isShuffle(pose.stepHeading)) {
    const angle = phase * fullTurn;
    const open = (1 - Math.cos(angle)) / 2;
    const hop = Math.max(0, -Math.sin(angle)) * shuffle.hop;
    const ankles = standing.map((ankle, index) =>
      add(ankle, point(sides[index] * open * shuffle.spread, hop, 0)),
    );
    return { ankles, drop: stance.drop + shuffle.drop * open - hop };
  }
  const stride = strides[steps];
  const angle = headingAngle(pose.stepHeading);
  const way = point(Math.sin(angle), 0, Math.cos(angle));
  const reach = isBackward(pose.stepHeading) ? stride.reach * backwardReach : stride.reach;
  let drop = stance.drop;
  const ankles = standing.map((ankle, index) => {
    const step = strideStepOf((phase + index / 2) % 1, steps, reach);
    if (step.isMidStance) {
      drop = stance.drop + stride.bob;
    }
    return add(add(ankle, scaled(way, step.along)), point(0, step.lift, 0));
  });
  return { ankles, drop };
}

/**
 * A foot `phase` 0..1 into its stride: on the floor pushing back from `reach` in front to
 * `reach` behind, then swinging forward lifted.
 */
function strideStepOf(
  phase: number,
  stride: SteppingStride,
  reach: number,
): { along: number; lift: number; isMidStance: boolean } {
  const { stance, lift } = strides[stride];
  if (phase < stance) {
    const progress = phase / stance;
    return {
      along: reach * (1 - 2 * progress),
      lift: 0,
      isMidStance: Math.abs(progress - midStance.center) < midStance.halfLength,
    };
  }
  const progress = (phase - stance) / (1 - stance);
  return {
    along: -reach * Math.cos(Math.PI * progress),
    lift: lift * Math.sin(Math.PI * progress),
    isMidStance: false,
  };
}

/** Straight or diagonally forward relative to the body; neither a shuffle nor a step back. */
export function isForwardStep(stepHeading: number): boolean {
  return stepHeading < quarterTurn || stepHeading > headingSteps - quarterTurn;
}

function isShuffle(stepHeading: number): boolean {
  return stepHeading === quarterTurn || stepHeading === headingSteps - quarterTurn;
}

function isBackward(stepHeading: number): boolean {
  return stepHeading > quarterTurn && stepHeading < headingSteps - quarterTurn;
}

/**
 * The free hand when the stroke doesn't move it: raised high in joy, stretched out to leave the
 * ball to the partner, out for balance in a skid, pumping while running, on
 * the racket's throat in the ready position, otherwise hanging.
 */
function restingFreeHand(
  pose: CharacterPose,
  shoulder: Vector,
  racketHand: Vector,
  racketDirection: Vector,
): Vector {
  if (pose.freeArm === FreeArm.Up) {
    return add(shoulder, raisedFist.offset);
  }
  if (pose.freeArm === FreeArm.Aside) {
    return add(shoulder, asideHand);
  }
  if (pose.freeArm === FreeArm.Across) {
    return add(shoulder, acrossHand);
  }
  if (pose.stride === Stride.Skid && pose.strideFrame !== null) {
    return add(shoulder, skiddingHand);
  }
  if (pose.strideFrame !== null && pose.stride !== Stride.Skid && isPumping(pose)) {
    // The arm swings with the opposite leg: the right one, half a cycle behind the left.
    const phase = (pose.strideFrame / strideCycle.frames + 1 / 2) % 1;
    const swing = strideStepOf(phase, pose.stride, 1).along;
    return add(
      shoulder,
      point(
        runningArm.inward,
        -runningArm.drop + Math.max(0, swing) * runningArm.rise,
        swing * runningArm.swing,
      ),
    );
  }
  if (pose.stance === Stance.Crouch && pose.swing === SwingPose.Carry) {
    return add(racketHand, scaled(racketDirection, throatReach));
  }
  return add(shoulder, hangingHand);
}

/** Running, not shuffling, the free arm pumps with its elbow back. */
function isPumping(pose: CharacterPose): boolean {
  return pose.strideFrame !== null && !isShuffle(pose.stepHeading) && pose.freeArm === FreeArm.Hang;
}
