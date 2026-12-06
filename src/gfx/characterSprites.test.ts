import { describe, expect, it } from 'vitest';
import { playerPalettes } from '../config/palettes.js';
import {
  characterBytes,
  FreeArm,
  headingSteps,
  Mood,
  playerAppearance,
  Stance,
  Stride,
  SwingPose,
  type CharacterPose,
} from './characterSprites.js';

const standing: CharacterPose = {
  scale: 1,
  heading: 0,
  strideFrame: null,
  stride: Stride.Run,
  stepHeading: 0,
  lean: 0,
  swing: SwingPose.Dive,
  swingTo: SwingPose.Dive,
  swingBlend: 0,
  stance: Stance.Stand,
  freeArm: FreeArm.Hang,
  mood: Mood.Neutral,
};
const palette = playerPalettes[0][0];
const alphaAt = (bytes: Uint8ClampedArray, index: number): number => bytes[index * 4 + 3];
const opaquePixels = (bytes: Uint8ClampedArray): number =>
  Array.from({ length: bytes.length / 4 }, (_, index) => alphaAt(bytes, index)).filter(Boolean)
    .length;

describe('a falling body', () => {
  it('without a fall is the upright body', () => {
    const upright = characterBytes(palette, playerAppearance, standing);
    const noFall = characterBytes(palette, playerAppearance, {
      ...standing,
      tumble: { share: 0, way: 3, brace: 0 },
    });
    expect(noFall).toEqual(upright);
  });

  it('is drawn whole at every step, whichever way, from every side', () => {
    const upright = opaquePixels(characterBytes(palette, playerAppearance, standing));
    for (let heading = 0; heading < headingSteps; heading++) {
      for (let way = 0; way < headingSteps; way++) {
        for (const share of [1 / 3, 2 / 3, 1]) {
          const bytes = characterBytes(palette, playerAppearance, {
            ...standing,
            heading,
            tumble: { share, way, brace: share },
          });
          // Not clipped away or lost, though falling toward the camera it is foreshortened.
          expect(opaquePixels(bytes)).toBeGreaterThan(upright * 0.2);
        }
      }
    }
  });
});
