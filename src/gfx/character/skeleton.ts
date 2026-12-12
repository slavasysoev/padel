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
import {
  Stance,
  Stride,
  headingSteps,
  type CharacterPose,
  strideCycle,
  quarterTurn,
  FreeArm,
  SwingPose,
  type StanceShape,
  type SteppingStride,
} from './types.js';
import {
  modulo,
  clamp,
  degreesToRadians,
  linearInterpolation,
  fullTurn,
} from '../../utils/math.js';
import type { Fall } from './fall.js';
import { poses } from './poses.js';

/** Two bones: from the root (hip, shoulder) through the joint (knee, elbow) to the end. */
export type Limb = { root: Vector; joint: Vector; end: Vector };

/** Left, then right. */
export const sides = [-1, 1];
/** A limb never folds flat: its root and end stay at least this much farther apart. */
const limbMinGap = 0.01;

/** Sitting, the hips are this high above the floor under the feet: a shin and the ankle. */
export const seatHeight = poses.body.ankleHeight + poses.body.shin;

function stanceShapeOf(stance: Stance): StanceShape {
  if (stance === Stance.Sit) {
    const { hipsForward, spread } = poses.motion.sitting;
    return {
      drop: poses.body.hipHeight - seatHeight,
      hipsForward,
      spread,
      reach: hipsForward + poses.body.thigh,
      step: 0,
    };
  }
  return poses.stances[stance];
}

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
  const stance = stanceShapeOf(pose.stance);
  const { ankles, drop } = feetOf(pose, stance, fall);
  const from = poses.hands[pose.swing];
  const to = poses.hands[pose.swingTo];
  const fraction = pose.swingBlend;
  const shoulderTurn = degreesToRadians(linearInterpolation(from.twist, to.twist, fraction));
  const hipTurn = shoulderTurn * poses.motion.hipTurnShare;
  // A falling body doesn't lean: it falls.
  const lean = fall.isFallen ? 0 : pose.lean * poses.motion.leanShift.shoulders;
  const placedLimb = (limb: Limb): Limb => ({
    root: fall.place(limb.root),
    joint: fall.place(limb.joint),
    end: fall.place(limb.end),
  });
  const lowered = (vector: Vector): Vector => point(vector.x, vector.y - drop, vector.z);

  const legs = sides.map((side, index) => {
    const hip = turned(
      point(side * poses.body.hipHalfWidth, poses.body.hipHeight - drop, stance.hipsForward),
      hipTurn,
    );
    const pole = sided(poses.motion.kneePole, side);
    if (fall.isFallen && fall.tumble.isGrounded) {
      // The trunk goes over at the hips; the feet go from where they stand to where they lie.
      const standing = standingAnkles(stance)[index];
      const ankle = mix(standing, fall.place(ankles[index]), fall.tumble.share);
      return bentLimb(fall.place(hip), ankle, poses.body.thigh, poses.body.shin, fall.rotate(pole));
    }
    return placedLimb(bentLimb(hip, ankles[index], poses.body.thigh, poses.body.shin, pole));
  });

  const shoulderCenter = point(0, poses.body.shoulderHeight - drop, lean);
  const shoulders = sides.map((side) =>
    add(
      shoulderCenter,
      turned(point(side * poses.body.shoulderHalfWidth * girth, 0, 0), shoulderTurn),
    ),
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
    const reach = Math.min(
      poses.fall.braceReach,
      fall.place(shoulders[0]).y - poses.fall.palmHeight,
    );
    const floor = add(shoulders[0], scaled(fall.unrotate(point(0, -1, 0)), reach));
    freeHand = mix(freeHand, floor, fall.tumble.brace);
  }
  const { motion } = poses;
  const freeElbowPole = isPumping(pose) ? motion.pumpingElbowPole : sided(motion.elbowPole, -1);
  const armScale = pose.armScale ?? 1;
  // Longer arms put the hands as much farther from the shoulders.
  const arm = (shoulder: Vector, hand: Vector, pole: Vector): Limb =>
    bentLimb(
      shoulder,
      mix(shoulder, hand, armScale),
      poses.body.upperArm * armScale,
      poses.body.forearm * armScale,
      pole,
    );
  const arms = [
    arm(shoulders[0], freeHand, freeElbowPole),
    arm(shoulders[1], racketHand, sided(poses.motion.elbowPole, 1)),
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
      side * (poses.body.hipHalfWidth + stance.spread),
      poses.body.ankleHeight + (side > 0 ? (stance.raise ?? 0) : 0),
      (side < 0 ? stance.step : 0) + stance.reach,
    ),
  );
}

/** Where the ankles are, and how far the body drops: the stance, plus the stride's bob or hop. */
function feetOf(
  pose: CharacterPose,
  stance: StanceShape,
  fall: Fall,
): { ankles: Vector[]; drop: number } {
  if (fall.isFallen) {
    // The knees bend and the feet come up behind the falling body.
    const ankles = standingAnkles(poses.stances.stand).map((ankle, index) =>
      add(ankle, scaled(poses.fall.tuck[index], fall.tumble.kick)),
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
    const leading = way.x > poses.motion.skid.sideways ? 1 : 0;
    const ankles = standing.map((ankle, index) =>
      add(
        ankle,
        scaled(way, index === leading ? poses.motion.skid.lead : -poses.motion.skid.trail),
      ),
    );
    return { ankles, drop: stance.drop + poses.motion.skid.drop };
  }
  const { stride: steps } = pose;
  const phase = pose.strideFrame / strideCycle.frames;
  if (isShuffle(pose.stepHeading)) {
    const angle = phase * fullTurn;
    const open = (1 - Math.cos(angle)) / 2;
    const hop = Math.max(0, -Math.sin(angle)) * poses.motion.shuffle.hop;
    const ankles = standing.map((ankle, index) =>
      add(ankle, point(sides[index] * open * poses.motion.shuffle.spread, hop, 0)),
    );
    return { ankles, drop: stance.drop + poses.motion.shuffle.drop * open - hop };
  }
  const stride = poses.motion.strides[steps];
  const angle = headingAngle(pose.stepHeading);
  const way = point(Math.sin(angle), 0, Math.cos(angle));
  const backward = poses.motion.backwardReach;
  const reach = isBackward(pose.stepHeading) ? stride.reach * backward : stride.reach;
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
  const { stance, lift } = poses.motion.strides[stride];
  if (phase < stance) {
    const progress = phase / stance;
    return {
      along: reach * (1 - 2 * progress),
      lift: 0,
      isMidStance:
        Math.abs(progress - poses.motion.midStance.center) < poses.motion.midStance.halfLength,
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
    return add(shoulder, poses.motion.raisedFist.offset);
  }
  if (pose.freeArm === FreeArm.Aside) {
    return add(shoulder, poses.motion.freeHands.aside);
  }
  if (pose.freeArm === FreeArm.Across) {
    return add(shoulder, poses.motion.freeHands.across);
  }
  if (pose.stride === Stride.Skid && pose.strideFrame !== null) {
    return add(shoulder, poses.motion.freeHands.skid);
  }
  if (pose.strideFrame !== null && pose.stride !== Stride.Skid && isPumping(pose)) {
    // The arm swings with the opposite leg: the right one, half a cycle behind the left.
    const phase = (pose.strideFrame / strideCycle.frames + 1 / 2) % 1;
    const swing = strideStepOf(phase, pose.stride, 1).along;
    return add(
      shoulder,
      point(
        poses.motion.runningArm.inward,
        -poses.motion.runningArm.drop + Math.max(0, swing) * poses.motion.runningArm.rise,
        swing * poses.motion.runningArm.swing,
      ),
    );
  }
  if (pose.stance === Stance.Crouch && pose.swing === SwingPose.Carry) {
    return add(racketHand, scaled(racketDirection, poses.motion.throatReach));
  }
  return add(shoulder, poses.motion.freeHands.hang);
}

/** Running, not shuffling, the free arm pumps with its elbow back. */
function isPumping(pose: CharacterPose): boolean {
  return pose.strideFrame !== null && !isShuffle(pose.stepHeading) && pose.freeArm === FreeArm.Hang;
}
