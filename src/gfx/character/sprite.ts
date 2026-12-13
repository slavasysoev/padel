// Sprites of the players, the spectators and the umpire: a body of joints posed in 3D, turned to
// face one of sixteen ways, drawn into a pixel grid from simple shapes, outlined; the players' are
// cached per pose.
// Body space is in sprite units: x to the body's right, y up from the floor, z forward. Sprite
// space: x to the screen's right from the body's center, y down from the feet; a sprite of
// scale 1 has 1 pixel per unit.
import type { CharacterPalette } from '../../config/palettes.js';
import { type Appearance, type CharacterPose, spriteGrid, FreeArm } from './types.js';
import { createCanvas, putPixels } from '../canvas.js';
import { SpriteCanvas, type Part } from './spriteCanvas.js';
import { Fall, upright } from './fall.js';
import { View, type Projected } from './view.js';
import { headingAngle } from './vector.js';
import { skeletonOf, type Skeleton, sides } from './skeleton.js';
import { drawLeg, fallenTorsoCenter, drawTorso, armParts, heldParts } from './drawBody.js';
import { headCenterOf, drawHead, hairTailParts } from './drawHead.js';

const cache = new WeakMap<CharacterPalette, Map<string, HTMLCanvasElement>>();
/**
 * Sprites kept per palette. A match shows far more poses than it reuses, so the least recently
 * drawn go: a new one takes a fraction of a millisecond to draw.
 */
const cachedSpritesPerPalette = 400;

/** Cached by the palette and the pose: a palette must belong to one appearance. */
export function characterSprite(
  palette: CharacterPalette,
  appearance: Appearance,
  pose: CharacterPose,
): HTMLCanvasElement {
  let sprites = cache.get(palette);
  if (!sprites) {
    sprites = new Map();
    cache.set(palette, sprites);
  }
  const key = [
    pose.scale,
    pose.heading,
    pose.strideFrame,
    pose.stride,
    pose.stepHeading,
    pose.swing,
    pose.swingTo,
    pose.swingBlend,
    pose.stance,
    pose.lean,
    pose.freeArm,
    pose.mood,
    pose.headYaw,
    pose.armScale,
    pose.tumble?.share,
    pose.tumble?.way,
    pose.tumble?.brace,
    pose.tumble?.kick,
    pose.tumble?.isGrounded,
  ].join('|');
  let sprite = sprites.get(key);
  if (sprite) {
    // Moved to the end: the first one is the least recently drawn.
    sprites.delete(key);
  } else {
    sprite = buildCharacter(palette, appearance, pose);
  }
  sprites.set(key, sprite);
  const oldest = sprites.keys().next();
  if (sprites.size > cachedSpritesPerPalette && !oldest.done) {
    sprites.delete(oldest.value);
  }
  return sprite;
}

function buildCharacter(
  palette: CharacterPalette,
  appearance: Appearance,
  pose: CharacterPose,
): HTMLCanvasElement {
  const canvas = createCanvas(spriteGrid.width, spriteGrid.height);
  const image = new ImageData(
    characterBytes(palette, appearance, pose),
    spriteGrid.width,
    spriteGrid.height,
  );
  putPixels(canvas, image);
  return canvas;
}

/** The character's sprite as RGBA bytes of the sprite grid, row by row: needs no canvas. */
export function characterBytes(
  palette: CharacterPalette,
  appearance: Appearance,
  pose: CharacterPose,
): Uint8ClampedArray<ArrayBuffer> {
  const sprite = new SpriteCanvas(pose.scale);
  const fall = new Fall(pose.tumble ?? upright);
  const view = new View(headingAngle(pose.heading), appearance.girth, fall);
  drawCharacter(sprite, palette, appearance, pose, skeletonOf(pose, appearance.girth, fall), view);
  sprite.outline(palette.outline);
  return sprite.toBytes();
}

/** The free hand of a player in a pose: pixels from the feet, and how near the camera. */
export type HandSpot = Projected;

export function freeHandSpot({ girth }: Appearance, pose: CharacterPose): HandSpot {
  const fall = new Fall(pose.tumble ?? upright);
  const hand = skeletonOf(pose, girth, fall).arms[0].end;
  const { x, y, depth } = new View(headingAngle(pose.heading), girth, fall).project(hand);
  return { x: x * pose.scale, y: y * pose.scale, depth };
}
/** The torso and the head stand just behind anything level with the body's middle. */
export const torsoDepth = -1;
export const headDepth = -0.9;

/** What a part of the body is: the player sheets (scripts/playerSheets.ts) take them apart. */
export const PartKind = {
  Leg: 'leg',
  Torso: 'torso',
  Head: 'head',
  HairTail: 'hairTail',
  FreeArm: 'freeArm',
  RacketArm: 'racketArm',
  Held: 'held',
} as const;
export type PartKind = (typeof PartKind)[keyof typeof PartKind];
export type KindedPart = Part & { kind: PartKind };

function drawCharacter(
  sprite: SpriteCanvas,
  palette: CharacterPalette,
  appearance: Appearance,
  pose: CharacterPose,
  skeleton: Skeleton,
  view: View,
): void {
  const parts = characterParts(sprite, palette, appearance, pose, skeleton, view);
  parts.sort((first, second) => first.depth - second.depth);
  for (const part of parts) {
    part.draw();
  }
}

/** Every part of the body, to draw nearest last. */
export function characterParts(
  sprite: SpriteCanvas,
  palette: CharacterPalette,
  appearance: Appearance,
  pose: CharacterPose,
  skeleton: Skeleton,
  view: View,
): KindedPart[] {
  const legs = sides
    .map((side, index) => ({ side, leg: skeleton.legs[index] }))
    .sort(
      (first, second) => view.project(first.leg.root).depth - view.project(second.leg.root).depth,
    );
  const { isFallen } = skeleton.fall;
  // Upright, the legs are behind the shorts: the far one first.
  const legParts: KindedPart[] = legs.map(({ side, leg }) => ({
    kind: PartKind.Leg,
    depth: isFallen ? view.project(leg.joint).depth : -Number.MAX_VALUE,
    draw: () => {
      drawLeg(sprite, view, palette, appearance.hasTrousers, leg, side);
    },
  }));
  const [freeArm, racketArm] = skeleton.arms;
  const headView = view.turnedBy(pose.headYaw ?? 0);
  const headLocal = headCenterOf(pose, skeleton);
  const headCenter = skeleton.fall.place(headLocal);
  const kinded =
    (kind: PartKind) =>
    (part: Part): KindedPart => ({ ...part, kind });
  return [
    ...legParts,
    {
      kind: PartKind.Torso,
      depth: isFallen ? view.project(fallenTorsoCenter(skeleton)).depth : torsoDepth,
      draw: () => {
        drawTorso(sprite, view, palette, skeleton);
      },
    },
    {
      kind: PartKind.Head,
      depth: isFallen ? view.project(headCenter).depth : headDepth,
      draw: () => {
        drawHead(sprite, view, headView, palette, appearance, pose.mood, skeleton, headLocal);
      },
    },
    ...hairTailParts(sprite, headView, palette, appearance.hairStyle, headCenter).map(
      kinded(PartKind.HairTail),
    ),
    ...armParts(sprite, view, palette, freeArm, pose.freeArm === FreeArm.Up).map(
      kinded(PartKind.FreeArm),
    ),
    ...armParts(sprite, view, palette, racketArm, false).map(kinded(PartKind.RacketArm)),
    ...heldParts(sprite, view, palette, appearance, racketArm.end, skeleton).map(
      kinded(PartKind.Held),
    ),
  ];
}
