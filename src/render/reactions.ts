// How the team that lost a point takes it, and what the others do between points.
import { SwingPose } from '../gfx/characterSprites.js';
import { rituals } from '../config/render.js';

/** After their own error: head in the hands; the point was won off them: arms spread. */
const ownErrorReactions = [SwingPose.Despair, SwingPose.Shrug];
const wonOffThemReactions = [SwingPose.Shrug, SwingPose.Despair];

/** The loser's pose in the moment after the point; the partners react differently. */
export function reactionPoseOf(isOwnError: boolean, indexInTeam: number): SwingPose {
  const reactions = isOwnError ? ownErrorReactions : wonOffThemReactions;
  return reactions[indexInTeam % reactions.length];
}

/** Whether the player at `playerIndex` wipes their brow at `time`: each in turn, now and then. */
export function isWipingBrow(time: number, playerIndex: number): boolean {
  const phase = (time + playerIndex * rituals.stagger) % rituals.period;
  return phase < rituals.wipeTime;
}
