import { crowd } from '../../config/crowd.js';
import { linearInterpolation } from '../../utils/math.js';
import { matchState, rallyState } from '../state.js';
import { Phase } from '../types.js';

/** Target murmur level of the stands: silence on serve, rising with rally length. */
export function crowdMood(): number {
  const mood = crowd.mood;
  if (matchState.isDemo) {
    return mood.demo;
  }
  if (matchState.isPaused) {
    return mood.paused;
  }
  if (matchState.phase === Phase.Serve) {
    return mood.serve;
  }
  if (matchState.phase === Phase.Rally) {
    return linearInterpolation(mood.rallyBase, 1, Math.min(1, rallyState.hits / crowd.peakHits));
  }
  return mood.pointOver;
}
