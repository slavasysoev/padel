// The baked frames of the stands: each crowd mood and each step of the way between two moods.
import { crowdView } from '../config/venue.js';
import { linearInterpolation } from '../utils/math.js';
import { CrowdMode } from './spectators.js';

/** Stand mood; `crowdFrames` background frames are baked for each. */
export const crowdModes: readonly CrowdMode[] = [CrowdMode.Calm, CrowdMode.Tense, CrowdMode.Cheer];
export const crowdFrames = 2;

/** A background frame of the stands in the mood `to` at `step` of the way from `from`; 0 — arrived. */
export type BackgroundFrame = { from: CrowdMode; to: CrowdMode; step: number; frameIndex: number };

/** The frames of every mood and of every way between two moods. */
export function allBackgroundFrames(): BackgroundFrame[] {
  const all: BackgroundFrame[] = [];
  for (const to of crowdModes) {
    for (const from of crowdModes) {
      // Step 0 is the mood `to` itself, the same whichever mood it came from: listed once.
      const firstStep = from === to ? 0 : 1;
      const lastStep = from === to ? 0 : crowdView.transitionSteps;
      for (let step = firstStep; step <= lastStep; step++) {
        for (let frameIndex = 0; frameIndex < crowdFrames; frameIndex++) {
          all.push({ from, to, step, frameIndex });
        }
      }
    }
  }
  return all;
}

/** The share of the crowd standing in the frame. */
export function standShareOf(frame: BackgroundFrame): number {
  return linearInterpolation(
    crowdView.stand[frame.from],
    crowdView.stand[frame.to],
    1 - frame.step / (crowdView.transitionSteps + 1),
  );
}
