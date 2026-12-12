import { HairStyle, type HatStyle, Mood, type CharacterPose, type Appearance } from './types.js';
import { type Vector, point, add } from './vector.js';
import { type Shape, type SpriteCanvas, sampleStep, type Part, placed } from './spriteCanvas.js';
import type { Skeleton } from './skeleton.js';
import { poses } from './poses.js';
import type { View } from './view.js';
import type { CharacterPalette } from '../../config/palettes.js';
import type { Position } from '../../utils/geometry.js';
import { colors } from '../../config/render.js';

/** Squarer than an ellipse, so that the crown and the chin are round, not pointed. */
const head = { radiusX: 4.5, radiusY: 5, exponent: 2.5 };
/** The hair stands out of the head by this much, sprite units. */
const hairVolume = 0.6;
/**
 * The head is a ball, seen from `viewTilt` above. On its surface (unit directions in body
 * space) the hair covers it above `hairlineY`; behind `backZ` down to `napeY`; and above the
 * ears: beyond `sideX` to the side, above `sideY`, behind `sideZ`. The headband wraps it
 * between `headband` heights.
 */
const hair = {
  hairlineY: 0.45,
  backZ: 0.1,
  napeY: -0.26,
  sideX: 0.85,
  sideY: 0.1,
  sideZ: 0.4,
};
/** Long hair covers the back and the sides lower down; a bald head has none. */
const longHair = { napeY: -0.8, sideY: -0.5 };
/**
 * Hair hanging from the head, sprite units from its center in body space: long hair falls down
 * the back to the shoulders, a ponytail sticks out back and down.
 */
const hairTails: Record<HairStyle, { from: Vector; to: Vector; thickness: number } | null> = {
  short: null,
  long: { from: { x: 0, y: 0, z: -3 }, to: { x: 0, y: -9, z: -3.5 }, thickness: 6 },
  ponytail: { from: { x: 0, y: 2, z: -4.5 }, to: { x: 0, y: -3, z: -7 }, thickness: 2.5 },
  bald: null,
};
const headband = { bottomY: 0.4, topY: 0.6 };
/** The beard covers the front of the head below `topY`, in head radii. */
const beard = { topY: -0.38, frontZ: 0.2 };
/**
 * The crown covers the head above `crownY`, in head radii. The brim is a flat disc `brimY` head
 * radii above the head's center and `brimRadius` wide, `brimForward` in front of the center; only
 * the part of it beyond `brimFrom` forward shows, so a cap's brim is the visor before its forehead.
 * Sprite units.
 */
const hats: Record<
  HatStyle,
  { crownY: number; brimY: number; brimRadius: number; brimForward: number; brimFrom: number }
> = {
  cap: { crownY: 0.35, brimY: 0.35, brimRadius: 4, brimForward: 3, brimFrom: 3.5 },
  sunHat: { crownY: 0.4, brimY: 0.4, brimRadius: 6.5, brimForward: 0, brimFrom: -6.5 },
};
/**
 * The head is lit as a ball from the upper left and in front: `light` on the drawn oval (u right,
 * v down, out toward the camera). The skin is lit above `skinLight` and shaded below
 * `skinShade`, the hair lit above `hairLight`; an ear beyond `cheekShadeU` is shaded.
 */
const headShading = {
  light: { u: -0.5, v: -0.55, out: 0.67 },
  skinLight: 0.8,
  skinShade: 0.25,
  hairLight: 0.78,
  cheekShadeU: 0.55,
};
/** Points of the face in body space, in head radii. */
const face = {
  eyes: [
    { x: -0.55, y: 0.07, z: 0.75 },
    { x: 0.55, y: 0.07, z: 0.75 },
  ],
  mouth: { x: 0, y: -0.34, z: 0.75 },
  nose: { x: 0, y: -0.05, z: 0.95 },
  ears: [
    { x: -1, y: -0.05, z: 0 },
    { x: 1, y: -0.05, z: 0 },
  ],
};
/**
 * How much a feature must face the camera to show; the nose sticks out side-on, and facing the
 * camera shows as its shadow below it.
 */
const featureFacing = { eye: 0.2, mouth: 0.15, ear: -0.4, noseSideU: 0.85, noseFront: 0.6 };
const eye: Shape = { x: -0.5, y: -1, width: 1, height: 2 };
/** Eyes narrowed in a smile or half shut when tired: their top part. */
const narrowEyeHeight = 1;
/** A dark lens over each eye, around its spot, and the bridge between them. */
const lens: Shape = { x: -1, y: -1, width: 2, height: 2 };
const bridgeHeight = 0.8;
/** The ear on the left of the head; mirrored on the right, so that both stick out. */
const ear: Shape = { x: -0.6, y: -1, width: 1, height: 2 };
const nose = { width: 1, height: 1.5, inset: 0.2 };
const noseShadow: Shape = { x: -0.5, y: 0, width: 1, height: 1 };
/** Seen from the front, the mouth around its spot. */
const frontMouths: Record<Mood, readonly Shape[]> = {
  neutral: [{ x: -1, y: -0.3, width: 2, height: 0.6 }],
  happy: [
    { x: -1, y: -0.2, width: 2, height: 1 },
    { x: -2, y: -1.2, width: 1, height: 1 },
    { x: 1, y: -1.2, width: 1, height: 1 },
  ],
  sad: [
    { x: -1, y: -1.2, width: 2, height: 1 },
    { x: -2, y: -0.2, width: 1, height: 1 },
    { x: 1, y: -0.2, width: 1, height: 1 },
  ],
  shout: [{ x: -1, y: -1.2, width: 2, height: 2 }],
  tired: [{ x: -0.5, y: -0.8, width: 1, height: 1.5 }],
  tense: [{ x: -1.5, y: -0.4, width: 3, height: 0.8 }],
};
/** Side-on, facing right, the mouth shows its corner: up in a smile, down in a frown. */
const profileMouth: Shape = { x: -0.75, y: -0.3, width: 1.5, height: 0.6 };
const profileMouths: Record<Mood, readonly Shape[]> = {
  neutral: [profileMouth],
  happy: [profileMouth, { x: 0.25, y: -1.2, width: 1, height: 1 }],
  sad: [profileMouth, { x: 0.25, y: 0.3, width: 1, height: 1 }],
  shout: [{ x: -0.75, y: -1.2, width: 1.5, height: 1.5 }],
  tired: [{ x: -0.5, y: -0.8, width: 1, height: 1.5 }],
  tense: [{ x: -1.25, y: -0.4, width: 2, height: 0.8 }],
};
/** The mouth is drawn side-on once its spot is this far to the side of the head. */
const profileMouthU = 0.55;
/** The head hung in sorrow, sprite units lower. */
const hungHeadDrop = 1;

/** The head's center in body space: it leans with the body and hangs in sorrow. */
export function headCenterOf(pose: CharacterPose, skeleton: Skeleton): Vector {
  const hung = pose.mood === Mood.Sad ? hungHeadDrop : 0;
  const lean = skeleton.fall.isFallen ? 0 : pose.lean;
  return point(0, poses.body.headHeight - skeleton.drop - hung, lean * poses.motion.leanShift.head);
}

/**
 * The head at `headLocal`, a spot of the upright body; the fall places it. The neck is seen by
 * the body's `view`, the head itself by `headView`, which may be turned.
 */
export function drawHead(
  sprite: SpriteCanvas,
  view: View,
  headView: View,
  palette: CharacterPalette,
  appearance: Appearance,
  mood: Mood,
  skeleton: Skeleton,
  headLocal: Vector,
): void {
  const { fall } = skeleton;
  const headCenter = fall.place(headLocal);
  sprite.stroke(
    view.project(fall.place(point(0, poses.body.neck.bottom - skeleton.drop, skeleton.lean))),
    view.project(fall.place(point(0, poses.body.neck.top - skeleton.drop, headLocal.z))),
    palette.skinShade,
    poses.body.neck.thickness,
  );
  const { hat } = appearance;
  if (hat) {
    drawBrim(sprite, headView, hat, headCenter, false);
  }
  const center = headView.project(headCenter);
  const hairColor = (u: number, v: number): string =>
    lightOn(u, v) > headShading.hairLight ? palette.hairLight : palette.hair;
  // The hair's volume: a slightly bigger head behind the head, only where the hair is.
  const volume = { radiusX: head.radiusX + hairVolume, radiusY: head.radiusY + hairVolume };
  sprite.oval({ x: center.x, y: center.y, ...head, ...volume }, (u, v) => {
    const surface = headView.headSurfaceAt(u, v);
    const isCovered =
      (hat !== null && surface.y > hats[hat.style].crownY) ||
      (palette.headband !== null && isUnderHeadband(surface));
    return !isCovered && isHairAt(surface, appearance.hairStyle) ? hairColor(u, v) : null;
  });
  sprite.oval({ x: center.x, y: center.y, ...head }, (u, v) => {
    const surface = headView.headSurfaceAt(u, v);
    if (hat && surface.y > hats[hat.style].crownY) {
      return hat.color;
    }
    if (palette.headband && isUnderHeadband(surface)) {
      return palette.headband;
    }
    if (isHairAt(surface, appearance.hairStyle)) {
      return hairColor(u, v);
    }
    if (appearance.hasBeard && surface.y < beard.topY && surface.z > beard.frontZ) {
      return palette.hair;
    }
    const light = lightOn(u, v);
    if (light < headShading.skinShade || surface.z < -hair.backZ) {
      return palette.skinShade;
    }
    return light > headShading.skinLight ? palette.skinLight : palette.skin;
  });
  drawFace(sprite, headView, palette, appearance, mood, center);
  if (hat) {
    drawBrim(sprite, headView, hat, headCenter, true);
  }
}

/** How much light falls on the head's surface under a spot of its oval, −1..1. */
function lightOn(u: number, v: number): number {
  const { light } = headShading;
  const out = Math.sqrt(Math.max(0, 1 - u * u - v * v));
  return u * light.u + v * light.v + out * light.out;
}

function isUnderHeadband(surface: Vector): boolean {
  return surface.y > headband.bottomY && surface.y < headband.topY;
}

/** Whether the head's surface in this direction (body space) is under the hair. */
function isHairAt(surface: Vector, style: HairStyle): boolean {
  if (style === HairStyle.Bald) {
    return false;
  }
  const isBack = surface.z < hair.backZ;
  const isSide = Math.abs(surface.x) > hair.sideX && surface.z < hair.sideZ;
  const isLong = style === HairStyle.Long;
  return (
    surface.y > hair.hairlineY ||
    (isBack && surface.y > (isLong ? longHair.napeY : hair.napeY)) ||
    (isSide && surface.y > (isLong ? longHair.sideY : hair.sideY))
  );
}

/**
 * The hat's brim, point by point: the half behind the head's center before the head is drawn,
 * the half in front of it after.
 */
function drawBrim(
  sprite: SpriteCanvas,
  view: View,
  hat: { style: HatStyle; color: string },
  headCenter: Vector,
  isFront: boolean,
): void {
  const { brimY, brimRadius, brimForward, brimFrom } = hats[hat.style];
  const center = add(headCenter, view.rotate(point(0, brimY * head.radiusY, brimForward)));
  const centerDepth = view.project(headCenter).depth;
  for (let across = -brimRadius; across <= brimRadius; across += sampleStep) {
    for (let along = -brimRadius; along <= brimRadius; along += sampleStep) {
      if (across * across + along * along > brimRadius * brimRadius) {
        continue;
      }
      if (brimForward + along < brimFrom) {
        continue;
      }
      const spot = view.project(add(center, view.rotate(point(across, 0, along))));
      if (spot.depth > centerDepth === isFront) {
        sprite.plot(spot, () => hat.color);
      }
    }
  }
}

/** Long hair or a ponytail hanging from the head, at its own depth. */
export function hairTailParts(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  style: HairStyle,
  headCenter: Vector,
): Part[] {
  const tail = hairTails[style];
  if (!tail) {
    return [];
  }
  const from = view.project(add(headCenter, view.rotate(tail.from)));
  // An upright body's head is drawn level with its middle, however it leans, and the hair by it.
  const leanDepth = view.isFallen ? 0 : view.project(headCenter).depth;
  return [
    {
      depth: from.depth - leanDepth,
      draw: () => {
        const to = view.project(add(headCenter, view.rotate(tail.to)));
        sprite.stroke(from, to, palette.hair, tail.thickness);
      },
    },
  ];
}

/** The ears, the eyes, the mouth and, side-on, the nose: wherever they face the camera. */
function drawFace(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  { hasGlasses }: Appearance,
  mood: Mood,
  center: Position,
): void {
  const spotOf = (feature: Vector): { spot: Position; u: number; facing: number } => {
    const { u, v, facing } = view.headSpotOf(feature);
    return { spot: { x: center.x + u * head.radiusX, y: center.y + v * head.radiusY }, u, facing };
  };
  const mirrored = (shape: Shape): Shape => ({ ...shape, x: -shape.x - shape.width });
  for (const feature of face.ears) {
    const { spot, u, facing } = spotOf(feature);
    if (facing > featureFacing.ear) {
      const color = u < -headShading.cheekShadeU ? palette.skin : palette.skinShade;
      sprite.box(placed(u < 0 ? ear : mirrored(ear), spot), color);
    }
  }
  for (const feature of face.eyes) {
    const { spot, facing } = spotOf(feature);
    if (facing > featureFacing.eye) {
      const isNarrow = mood === Mood.Happy || mood === Mood.Tired;
      const shape = isNarrow ? { ...eye, height: narrowEyeHeight } : eye;
      sprite.box(placed(shape, spot), colors.eyes);
    }
  }
  if (hasGlasses) {
    const seen = face.eyes.map(spotOf).filter(({ facing }) => facing > featureFacing.eye);
    drawGlasses(
      sprite,
      seen.map(({ spot }) => spot),
    );
  }
  const mouth = spotOf(face.mouth);
  if (mouth.facing > featureFacing.mouth) {
    const isSideOn = Math.abs(mouth.u) > profileMouthU;
    const color = mood === Mood.Neutral ? palette.skinShade : colors.eyes;
    for (const shape of isSideOn ? profileMouths[mood] : frontMouths[mood]) {
      const isMirrored = isSideOn && mouth.u < 0;
      sprite.box(placed(isMirrored ? mirrored(shape) : shape, mouth.spot), color);
    }
  }
  const noseSpot = spotOf(face.nose);
  if (noseSpot.facing > featureFacing.noseFront) {
    sprite.box(placed(noseShadow, noseSpot.spot), palette.skinShade);
  }
  if (noseSpot.facing > 0 && Math.abs(noseSpot.u) > featureFacing.noseSideU) {
    const direction = Math.sign(noseSpot.u);
    const edge = center.x + direction * (head.radiusX - nose.inset);
    sprite.box(
      {
        x: direction > 0 ? edge : edge - nose.width,
        y: noseSpot.spot.y - nose.height / 2,
        width: nose.width,
        height: nose.height,
      },
      palette.skin,
    );
  }
}

/** Sunglasses over the eyes seen, left to right. */
function drawGlasses(sprite: SpriteCanvas, eyes: readonly Position[]): void {
  for (const spot of eyes) {
    sprite.box(placed(lens, spot), colors.glasses);
  }
  if (eyes.length === 2) {
    const [left, right] = [...eyes].sort((first, second) => first.x - second.x);
    const width = right.x - left.x;
    sprite.box({ x: left.x, y: left.y + lens.y, width, height: bridgeHeight }, colors.glasses);
  }
}
