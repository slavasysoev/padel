// Where the crowd looks: at every hit the spectators turn their heads toward the half of the
// court the ball goes to, each after their own delay, and keep them there until the next hit;
// but those under the ball follow it.
import { courtLength, netY } from '../../config/court.js';
import { linearInterpolation } from '../../utils/math.js';
import { crowdView, stands } from '../../config/venue.js';
import { opponentOf, yFromNet } from '../../game/courtGeometry.js';
import { ball, displayState, matchState, rallyState, timeSinceLastHit } from '../../game/state.js';
import { Phase } from '../../game/types.js';
import type { CrowdLook } from './spectators.js';

const look: CrowdLook = {
  y: null,
  previousY: null,
  hit: 0,
  stage: 0,
  ballY: null,
  ballStretch: null,
  waveY: null,
};
let seenHitTime = 0;

/** The wave runs from beyond the far end of the stands to beyond the near one. */
function waveCrest(): number | null {
  const { time, halfWidth, step } = crowdView.wave;
  if (displayState.waveRemaining <= 0) {
    return null;
  }
  const progress = 1 - displayState.waveRemaining / time;
  const crest = linearInterpolation(-halfWidth, courtLength + halfWidth, progress);
  return Math.round(crest / step) * step;
}

/** The crowd's look this frame; the same object every time. */
export function updateCrowdLook(): CrowdLook {
  const { delayStep, delaySteps, followStep } = crowdView.look;
  look.stage = Math.min(delaySteps, Math.floor(timeSinceLastHit() / delayStep));
  if (matchState.phase !== Phase.Rally) {
    // Between the points the crowd looks straight on.
    look.y = null;
    look.previousY = null;
    look.ballY = null;
    look.ballStretch = null;
  } else {
    if (rallyState.lastHitTime !== seenHitTime) {
      look.previousY = look.y;
      // The middle of the receiving court half, m along the court.
      look.y = yFromNet(opponentOf(rallyState.lastHitTeam), netY / 2);
      look.hit++;
    }
    look.ballY = Math.round(ball.y / followStep) * followStep;
    look.ballStretch = null;
    for (const segment of stands.segments) {
      if (look.ballY >= segment.fromY && look.ballY <= segment.toY) {
        look.ballStretch = segment;
      }
    }
  }
  seenHitTime = rallyState.lastHitTime;
  look.waveY = waveCrest();
  return look;
}
