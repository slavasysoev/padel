// The frames of the stands: each crowd mood and each step of the way between two moods.
import { crowdView } from '../../config/venue.js';
import type { SheetSprite } from '../../gfx/spriteSheet.js';
import { linearInterpolation } from '../../utils/math.js';
import { walkFrames } from './crowdArrival.js';
import {
  bakeSpectatorSprite,
  bakeWalkSprite,
  bakeWaveSprite,
  CrowdMode,
  gazes,
  spectatorSpriteName,
  type Spectator,
} from './spectators.js';

/** Stand mood; the crowd has `crowdFrames` animation frames in each. */
export const crowdModes: readonly CrowdMode[] = Object.values(CrowdMode);
export const crowdFrames = 2;

/** A frame of the stands in the mood `to` at `step` of the way from `from`; 0 — arrived. */
export type BackgroundFrame = { from: CrowdMode; to: CrowdMode; step: number; frameIndex: number };

/** The frames of every mood and of every way between two moods. */
function allBackgroundFrames(): BackgroundFrame[] {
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

/** Every sprite of the spectator: walking in, on a wave and in every pose of every frame. */
export function spectatorSprites(spectator: Spectator): SheetSprite[] {
  const sprites = [bakeWaveSprite(spectator)];
  for (let strideIndex = 0; strideIndex < walkFrames; strideIndex++) {
    sprites.push(bakeWalkSprite(spectator, strideIndex));
  }
  const names = new Set(sprites.map((sprite) => sprite.name));
  for (const frame of allBackgroundFrames()) {
    const standShare = standShareOf(frame);
    for (const gaze of gazes) {
      const name = spectatorSpriteName(spectator, frame.to, frame.frameIndex, standShare, gaze);
      if (!names.has(name)) {
        names.add(name);
        sprites.push(bakeSpectatorSprite(spectator, frame.to, frame.frameIndex, standShare, gaze));
      }
    }
  }
  return sprites;
}
