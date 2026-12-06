// How the teams take a point, and what the players do between points.
import { FreeArm, Stance, SwingPose } from '../gfx/characterSprites.js';
import { rituals } from '../config/render.js';

/** After their own error: head in the hands; the point was won off them: arms spread. */
const ownErrorReactions = [SwingPose.Despair, SwingPose.Shrug];
const wonOffThemReactions = [SwingPose.Shrug, SwingPose.Despair];

/** The loser's pose in the moment after the point; the partners react differently. */
export function reactionPoseOf(isOwnError: boolean, indexInTeam: number): SwingPose {
  const reactions = isOwnError ? ownErrorReactions : wonOffThemReactions;
  return reactions[indexInTeam % reactions.length];
}

/** A way to rejoice: the racket goes between `swing` and `swingTo`; `hasHops` — jumping with joy. */
type Cheer = {
  swing: SwingPose;
  swingTo: SwingPose;
  stance: Stance;
  freeArm: FreeArm;
  hasHops: boolean;
};

/** The racket and the fist up; both arms thrown up; or pumping the fist, knees bent. */
const cheers: readonly Cheer[] = [
  {
    swing: SwingPose.Raise,
    swingTo: SwingPose.Raise,
    stance: Stance.Stand,
    freeArm: FreeArm.Up,
    hasHops: true,
  },
  {
    swing: SwingPose.Cheer,
    swingTo: SwingPose.Cheer,
    stance: Stance.Stand,
    freeArm: FreeArm.Hang,
    hasHops: true,
  },
  {
    swing: SwingPose.FistLow,
    swingTo: SwingPose.FistHigh,
    stance: Stance.Crouch,
    freeArm: FreeArm.Hang,
    hasHops: false,
  },
];

/** The winner's way to rejoice after a point of this variant; the partners differ. */
export function cheerOf(variant: number, indexInTeam: number): Cheer {
  return cheers[(variant + indexInTeam) % cheers.length];
}

/** Whether the player at `playerIndex` wipes their brow at `time`: each in turn, now and then. */
export function isWipingBrow(time: number, playerIndex: number): boolean {
  const phase = (time + playerIndex * rituals.stagger) % rituals.period;
  return phase < rituals.wipeTime;
}
