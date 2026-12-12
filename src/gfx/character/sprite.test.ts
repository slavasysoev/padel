import { describe, expect, it } from 'vitest';
import { palette as colorPalette } from '../../config/palette.js';
import { playerPalettes } from '../../config/palettes.js';
import { racketReachZ } from '../../config/players.js';
import { camera } from '../../config/render.js';
import { serve, smashSpec } from '../../config/shots.js';
import { channelsOf } from '../../utils/color.js';
import { litEdge } from './spriteCanvas.js';
import { characterBytes } from './sprite.js';
import {
  FreeArm,
  headingSteps,
  Mood,
  playerAppearance,
  quarterTurn,
  Stance,
  spriteGrid,
  Stride,
  SwingPose,
  type CharacterPose,
} from './types.js';
import { headYawToward } from './skeleton.js';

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
      tumble: { share: 0, way: 3, brace: 0, kick: 0, isGrounded: false },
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
            tumble: { share, way, brace: share, kick: share, isGrounded: false },
          });
          // Not clipped away or lost, though falling toward the camera it is foreshortened.
          expect(opaquePixels(bytes)).toBeGreaterThan(upright * 0.2);
        }
      }
    }
  });
});

describe('a turned head', () => {
  const sideOn = { ...standing, heading: quarterTurn };
  const spriteRows = spriteGrid.height;
  /** The sprite's rows from the top, `rows` of them: the head and the neck of a standing body. */
  const upperRows = (bytes: Uint8ClampedArray, rows: number): Uint8ClampedArray =>
    bytes.subarray(0, rows * spriteGrid.width * 4);

  it('without a turn is the body as it was', () => {
    expect(characterBytes(palette, playerAppearance, { ...sideOn, headYaw: 0 })).toEqual(
      characterBytes(palette, playerAppearance, sideOn),
    );
  });

  it('changes the sprite but not the legs', () => {
    const straight = characterBytes(palette, playerAppearance, sideOn);
    const turned = characterBytes(palette, playerAppearance, { ...sideOn, headYaw: Math.PI / 4 });
    expect(turned).not.toEqual(straight);
    const legRows = spriteRows / 2;
    const fromRow = (bytes: Uint8ClampedArray): Uint8ClampedArray =>
      bytes.subarray(legRows * spriteGrid.width * 4);
    expect(fromRow(turned)).toEqual(fromRow(straight));
    expect(upperRows(turned, legRows)).not.toEqual(upperRows(straight, legRows));
  });
});

describe('the contact of a stroke', () => {
  // A color the player has not.
  const markedStrings = colorPalette.green[4];
  const [red, green, blue] = channelsOf(markedStrings);
  /** How high above the feet the top of the racket's strings is drawn, m of the near court. */
  function racketTopZ(swing: SwingPose): number {
    const bytes = characterBytes({ ...palette, racketStrings: markedStrings }, playerAppearance, {
      ...standing,
      swing,
      swingTo: swing,
    });
    const first = Array.from({ length: bytes.length / 4 }, (_, index) => index).find(
      (index) =>
        bytes[index * 4] === red && bytes[index * 4 + 1] === green && bytes[index * 4 + 2] === blue,
    );
    expect(first).toBeDefined();
    const row = Math.floor((first ?? 0) / spriteGrid.width);
    return (spriteGrid.originY - row) / (camera.focalLength / camera.distance);
  }

  it('overhead the racket is up where an overhead stroke is played', () => {
    for (const swing of [
      SwingPose.OverHit,
      SwingPose.OverBackhandHit,
      SwingPose.BandejaHit,
      SwingPose.ViboraHit,
      SwingPose.BandejaBackhandHit,
      SwingPose.ViboraBackhandHit,
      SwingPose.GanchoHit,
      SwingPose.GanchoBackhandHit,
    ]) {
      expect(racketTopZ(swing)).toBeGreaterThan(smashSpec.minZ);
      expect(racketTopZ(swing)).toBeGreaterThan(racketReachZ - 0.1);
    }
  });

  it('in a volley and a serve the racket is up at the ball', () => {
    for (const swing of [SwingPose.VolleyHit, SwingPose.BackhandVolleyHit, SwingPose.LowHit]) {
      expect(racketTopZ(swing)).toBeGreaterThan(serve.height);
    }
  });
});

describe('the head following something', () => {
  const step = (Math.PI * 2) / headingSteps;

  it('looks straight on at what is ahead, and turns after what is aside', () => {
    expect(headYawToward(0, 0, -5)).toBeCloseTo(0);
    expect(headYawToward(0, 5, -5)).toBeCloseTo(2 * step);
    expect(headYawToward(0, -5, -5)).toBeCloseTo(-2 * step);
    expect(headYawToward(headingSteps / 2, 0, 5)).toBeCloseTo(0);
  });

  it('turns no farther than the neck allows', () => {
    expect(headYawToward(0, 5, 1)).toBeCloseTo(3 * step);
    expect(headYawToward(0, -5, 1)).toBeCloseTo(-3 * step);
  });
});

describe('the shoes', () => {
  // Colors the player has not, each as it is and lit at the body's edge.
  const upper = colorPalette.green[4];
  const sole = colorPalette.green[2];
  const marks = new Map(
    [
      [upper, '#'],
      [sole, '='],
    ].flatMap(([color, mark]) =>
      [color, litEdge(color)].map((seen) => [channelsOf(seen).join(','), mark] as const),
    ),
  );
  /** The rows with the shoes: # — the upper, = — the sole. */
  function shoesOf(heading: number): string {
    const bytes = characterBytes({ ...palette, shoes: upper, shoesShade: sole }, playerAppearance, {
      ...standing,
      heading,
    });
    const rows = Array.from({ length: spriteGrid.height }, (_row, row) =>
      Array.from({ length: spriteGrid.width }, (_column, column) => {
        const start = (row * spriteGrid.width + column) * 4;
        return marks.get(bytes.subarray(start, start + 3).join(',')) ?? '.';
      })
        .join('')
        .slice(spriteGrid.originX - 8, spriteGrid.originX + 8),
    );
    return rows.filter((row) => /[#=]/.test(row)).join('\n');
  }

  it('show their near side, from every quarter', () => {
    expect(shoesOf(0)).toMatchInlineSnapshot(`
      "..#####..#####..
      ..#####..#####..
      ..#####..#####..
      ..=====..=====.."
    `);
    expect(shoesOf(2)).toMatchInlineSnapshot(`
      "....#####.......
      ...######.......
      ...=##########..
      ....====######..
      ........=####=..
      ..........==...."
    `);
    expect(shoesOf(quarterTurn)).toMatchInlineSnapshot(`
      "..........#.....
      ..........#.....
      .......####.....
      .......####.....
      .......####.....
      .......====....."
    `);
    expect(shoesOf(headingSteps / 2)).toMatchInlineSnapshot(`
      "..#####..#####..
      ..#####..#####..
      ..#####..#####..
      ..=====..=====.."
    `);
  });
});
