import {
  type Shape,
  type SpriteCanvas,
  sampleStep,
  type Section,
  placed,
  type Part,
} from './spriteCanvas.js';
import type { View, Projected } from './view.js';
import type { CharacterPalette } from '../../config/palettes.js';
import type { Limb, Skeleton } from './skeleton.js';
import { poses } from './poses.js';
import type { Position } from '../../utils/geometry.js';
import {
  add,
  scaled,
  normalized,
  subtract,
  point,
  type Vector,
  turned,
  mix,
  dot,
  cross,
} from './vector.js';
import { type Appearance, Held } from './types.js';
import { colors } from '../../config/render.js';

const sock = { height: 1 };
/** The shoe from the heel to the toe around the ankle, `soleHeight` of it the sole; set out by `outward`. */
const shoe = { halfWidth: 1.75, heel: -1, toe: 2.2, height: 2, soleHeight: 0.8, outward: 0.5 };

/** Shade thresholds across the torso, u −1..1 from its left edge to the right. */
const torsoShading = { shirtLightU: -0.67, shirtShadeU: 0.58, shortsShadeU: 0.42 };
/**
 * The chest is widest `drop` below the collar; the collar is `collarShare` of that wide, so that
 * the shoulders slope. The shorts flare by `shortsFlare` to their hem.
 */
const torsoShape = { chestDrop: 1.5, collarShare: 0.85, shortsFlare: 0.5 };
/** Front and back details show once the chest or the back turns this much toward the camera. */
const detailFacing = 0.4;
/** The polo's collar around the neck, the skin showing in its opening. */
const frontCollar: Shape = { x: -2, y: 0, width: 4, height: 1 };
const frontNeckline: Shape = { x: -0.5, y: 0, width: 1, height: 1.5 };
const frontLogo = { across: 3, height: 22.5, shape: { x: -1, y: 0, width: 2, height: 1 } };
const backCollar: Shape = { x: -2, y: 0, width: 4, height: 1 };
const backStripe = { height: 21, shape: { x: -1, y: -2, width: 2, height: 4 } };
const shortsSeam: Shape = { x: -0.5, y: -1.5, width: 1, height: 1.5 };
/** Sleeves: from `above` the shoulder down `share` of the upper arm. */
const sleeve = { above: 0.5, share: 0.45, thickness: 2.5 };

/**
 * The grip from the hand to the throat, then the head: `headLength` and `headWidth` from its
 * center. Drawn, the strings turn `faceTurn` of the way to the camera.
 */
const racket = { grip: 2.5, headLength: 3.6, headWidth: 2.8, gripThickness: 1.2, faceTurn: 0.6 };
/** Inside this squared radius of the racket head are the strings, outside — the frame. */
const racketStringsRadius = 0.5;

/**
 * Held things around the hand, sprite units: a phone. A flag's pole sticks out `below` under the
 * hand and `above` over it; the cloth hangs from its top to the back.
 */
const phone: Shape = { x: -0.75, y: -3, width: 1.5, height: 2.5 };
const flag = { below: 1, above: 12, length: 7, height: 4.5 };

/**
 * The leg, then the sock and the shoe; in trousers, the trousers down to the shoe. A leg behind
 * the body is shaded; one in front shows a shaded edge.
 */
export function drawLeg(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  hasTrousers: boolean,
  leg: Limb,
  side: number,
): void {
  const hip = view.project(leg.root);
  const knee = view.project(leg.joint);
  const ankle = view.project(leg.end);
  const isShaded = hip.depth < -1;
  const { isFallen } = view;
  const shade = hasTrousers ? palette.shortsShade : palette.skinShade;
  let color = hasTrousers ? palette.shorts : palette.skin;
  if (isShaded) {
    color = shade;
  }
  sprite.stroke(hip, knee, color, poses.body.legThickness);
  sprite.stroke(knee, ankle, color, poses.body.legThickness);
  if (!isShaded && !isFallen) {
    const edge = (spot: Position): Position => ({ x: spot.x + 1, y: spot.y });
    sprite.stroke(edge(hip), edge(knee), shade, 1);
    sprite.stroke(edge(knee), edge(ankle), shade, 1);
  }
  const sockTop = add(leg.end, scaled(normalized(subtract(leg.joint, leg.end)), sock.height));
  const sockColor = hasTrousers ? color : palette.socks;
  sprite.stroke(ankle, view.project(sockTop), sockColor, poses.body.legThickness);
  drawShoe(sprite, view, palette, add(leg.end, view.rotate(point(side * shoe.outward, 0, 0))));
}

/** A box from the heel to the toe, filled point by point: the nearest one shows in each pixel. */
function drawShoe(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  ankle: Vector,
): void {
  const depths = new Map<number, number>();
  for (
    let across = -shoe.halfWidth + sampleStep / 2;
    across < shoe.halfWidth;
    across += sampleStep
  ) {
    for (let along = shoe.heel + sampleStep / 2; along < shoe.toe; along += sampleStep) {
      for (let height = sampleStep / 2; height < shoe.height; height += sampleStep) {
        const offset = view.rotate(point(across, height - poses.body.ankleHeight, along));
        const color = height < shoe.soleHeight ? palette.shoesShade : palette.shoes;
        sprite.plotNearest(view.project(add(ankle, offset)), depths, color);
      }
    }
  }
}

export function drawTorso(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  skeleton: Skeleton,
): void {
  if (skeleton.fall.isFallen) {
    drawFallenTorso(sprite, view, palette, skeleton);
    return;
  }
  const { drop, lean, hipTurn, shoulderTurn } = skeleton;
  const { waistHalfWidth, halfWidth, shirtTop, shirtBottom } = poses.body;
  const hips = (height: number, width = waistHalfWidth): Section =>
    view.section(point(0, height - drop, 0), hipTurn, width);
  const shorts = hips(poses.body.shortsBottom, waistHalfWidth + torsoShape.shortsFlare);
  sprite.band(hips(poses.body.shortsTop), shorts, (u) =>
    u > torsoShading.shortsShadeU ? palette.shortsShade : palette.shorts,
  );
  if (Math.abs(Math.sin(view.angle + hipTurn)) < detailFacing * 2) {
    sprite.box(
      { ...shortsSeam, x: shorts.x + shortsSeam.x, y: shorts.y + shortsSeam.y },
      palette.shortsShade,
    );
  }
  const shirtAt = (u: number): string => {
    if (u < torsoShading.shirtLightU) {
      return palette.shirtLight;
    }
    return u > torsoShading.shirtShadeU ? palette.shirtShade : palette.shirt;
  };
  const shoulders = (height: number, width: number): Section =>
    view.section(point(0, height - drop, lean), shoulderTurn, width);
  const chest = shoulders(shirtTop - torsoShape.chestDrop, halfWidth);
  sprite.band(shoulders(shirtTop, halfWidth * torsoShape.collarShare), chest, shirtAt);
  sprite.band(chest, hips(shirtBottom), shirtAt);

  // A detail sits on the chest or the back: across it as the surface turns, level with the middle.
  const detailSpot = (height: number, across: number, forward: number): Position => {
    const middle = point(0, height - drop, lean);
    const surface = add(middle, turned(point(across, 0, forward), shoulderTurn));
    return { x: view.project(surface).x, y: view.project(middle).y };
  };
  const chestFacing = -Math.cos(view.angle + shoulderTurn);
  if (chestFacing > detailFacing) {
    const neckline = detailSpot(poses.body.shirtTop, 0, poses.body.halfDepth);
    sprite.box(placed(frontCollar, neckline), palette.shirtLight);
    sprite.box(placed(frontNeckline, neckline), palette.skin);
    const logo = detailSpot(frontLogo.height, frontLogo.across, poses.body.halfDepth);
    sprite.box(placed(frontLogo.shape, logo), palette.shirtLight);
  } else if (chestFacing < -detailFacing) {
    sprite.box(
      placed(backCollar, detailSpot(poses.body.shirtTop, 0, -poses.body.halfDepth)),
      palette.shirtShade,
    );
    const stripe = detailSpot(backStripe.height, 0, -poses.body.halfDepth);
    sprite.box(placed(backStripe.shape, stripe), palette.shirtLight);
  }
}

/** The middle of the fallen torso, in body space. */
export function fallenTorsoCenter(skeleton: Skeleton): Vector {
  const middle = (poses.body.shortsBottom + poses.body.shirtTop) / 2;
  return skeleton.fall.place(point(0, middle, 0));
}

/**
 * The torso lying or falling: a column of slices up the spine from the shorts to the collar, each
 * a flat oval across the spine, drawn from the far one to the near.
 */
function drawFallenTorso(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  skeleton: Skeleton,
): void {
  const { fall } = skeleton;
  const slices: { center: Projected; across: Position; deep: Position; color: string }[] = [];
  const offsetOf = (center: Vector, axis: Vector, centerSpot: Position): Position => {
    const end = view.project(add(center, fall.rotate(axis)));
    return { x: end.x - centerSpot.x, y: end.y - centerSpot.y };
  };
  for (let height = poses.body.shortsBottom; height <= poses.body.shirtTop; height += sampleStep) {
    const center = fall.place(point(0, height, 0));
    const centerSpot = view.project(center);
    slices.push({
      center: centerSpot,
      across: offsetOf(center, point(poses.body.halfWidth * view.girth, 0, 0), centerSpot),
      deep: offsetOf(center, point(0, 0, poses.body.halfDepth), centerSpot),
      color: height < poses.body.shirtBottom ? palette.shorts : palette.shirt,
    });
  }
  slices.sort((first, second) => first.center.depth - second.center.depth);
  for (const { center, across, deep, color } of slices) {
    const isShorts = color === palette.shorts;
    const shade = isShorts ? palette.shortsShade : palette.shirtShade;
    const light = isShorts ? palette.shorts : palette.shirtLight;
    const halfWidth = Math.hypot(across.x, deep.x);
    // Edge-on the slice is only a line along both its axes: the oval covers them when it shows.
    for (const axis of [across, deep]) {
      sprite.stroke(
        { x: center.x - axis.x, y: center.y - axis.y },
        { x: center.x + axis.x, y: center.y + axis.y },
        color,
        1,
      );
    }
    sprite.disc(center, across, deep, (_radius, column) => {
      const u = ((column + 1 / 2) / sprite.scale - center.x) / halfWidth;
      if (u < torsoShading.shirtLightU) {
        return light;
      }
      return u > torsoShading.shirtShadeU ? shade : color;
    });
  }
}

/** What the racket hand holds, at its own depth. */
export function heldParts(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  appearance: Appearance,
  hand: Vector,
  skeleton: Skeleton,
): Part[] {
  if (appearance.held === Held.Nothing) {
    return [];
  }
  if (appearance.held === Held.Racket) {
    const racketCenter = add(hand, scaled(skeleton.heldDirection, racket.grip + racket.headLength));
    return [
      {
        depth: view.project(racketCenter).depth,
        draw: () => {
          drawRacket(sprite, view, palette, hand, skeleton);
        },
      },
    ];
  }
  return [
    {
      depth: view.project(hand).depth,
      draw: () => {
        drawHeld(sprite, view, appearance, hand, skeleton.heldDirection);
      },
    },
  ];
}

/** A phone in the hand, or a flag on a pole pointing `direction` from it. */
function drawHeld(
  sprite: SpriteCanvas,
  view: View,
  appearance: Appearance,
  hand: Vector,
  direction: Vector,
): void {
  const spot = view.project(hand);
  if (appearance.held === Held.Phone) {
    sprite.box(placed(phone, spot), colors.phone);
    return;
  }
  const top = view.project(add(hand, scaled(direction, flag.above)));
  sprite.stroke(view.project(add(hand, scaled(direction, -flag.below))), top, colors.flagPole, 1);
  const isBackLeft = view.project(point(0, 0, -1)).x < 0;
  const stripeHeight = flag.height / appearance.flagStripes.length;
  appearance.flagStripes.forEach((color, index) => {
    sprite.box(
      {
        x: isBackLeft ? top.x - flag.length : top.x,
        y: top.y + index * stripeHeight,
        width: flag.length,
        height: stripeHeight,
      },
      color,
    );
  });
}

/** The upper arm with its sleeve, and the forearm: each drawn at its own depth. */
export function armParts(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  arm: Limb,
  hasFist: boolean,
): Part[] {
  const shoulder = view.project(arm.root);
  const elbow = view.project(arm.joint);
  const hand = view.project(arm.end);
  // Lit from the left: the arm behind the body, or on the right of it, is shaded.
  const isShaded = shoulder.depth < -1 || (shoulder.depth <= 1 && shoulder.x > 0);
  const skin = isShaded ? palette.skinShade : palette.skin;
  const sleeveColor = isShaded ? palette.shirtShade : palette.shirtLight;
  // A lit arm is round: its right edge is in shade.
  const limb = (from: Projected, to: Projected): void => {
    sprite.stroke(from, to, skin, poses.body.armThickness);
    if (!isShaded && !view.isFallen) {
      const edge = (spot: Position): Position => ({ x: spot.x + 1 / 2, y: spot.y });
      sprite.stroke(edge(from), edge(to), palette.skinShade, 1);
    }
  };
  return [
    {
      depth: (shoulder.depth + elbow.depth) / 2,
      draw: () => {
        limb(shoulder, elbow);
        sprite.stroke(
          view.project(add(arm.root, view.rotate(point(0, sleeve.above, 0)))),
          view.project(mix(arm.root, arm.joint, sleeve.share)),
          sleeveColor,
          sleeve.thickness,
        );
      },
    },
    {
      depth: (elbow.depth + hand.depth) / 2,
      draw: () => {
        limb(elbow, hand);
        if (hasFist) {
          const size = poses.motion.raisedFist.size;
          sprite.box(
            { x: hand.x - size / 2, y: hand.y - size / 2, width: size, height: size },
            skin,
          );
        }
      },
    },
  ];
}

/** The grip from the hand, then the head: the frame around checkered strings, as it faces the camera. */
function drawRacket(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  hand: Vector,
  skeleton: Skeleton,
): void {
  const direction = skeleton.heldDirection;
  const throat = add(hand, scaled(direction, racket.grip));
  sprite.stroke(view.project(hand), view.project(throat), colors.racketGrip, racket.gripThickness);
  const center = add(throat, scaled(direction, racket.headLength));
  // The strings turn partway to the camera, so that the racket never shows only its edge.
  const towardCamera = view.towardCamera();
  const facingSide = dot(skeleton.racketFace, towardCamera) < 0 ? -1 : 1;
  const drawnFace = add(skeleton.racketFace, scaled(towardCamera, facingSide * racket.faceTurn));
  const across = normalized(cross(drawnFace, direction));
  const centerSpot = view.project(center);
  const axisSpot = (axis: Vector, length: number): Position => {
    const end = view.project(add(center, scaled(axis, length)));
    return { x: end.x - centerSpot.x, y: end.y - centerSpot.y };
  };
  const along = axisSpot(direction, racket.headLength);
  const side = axisSpot(across, racket.headWidth);
  // Edge-on the head is only its frame: a line along both axes, covered when the face shows.
  for (const axis of [along, side]) {
    sprite.stroke(
      { x: centerSpot.x - axis.x, y: centerSpot.y - axis.y },
      { x: centerSpot.x + axis.x, y: centerSpot.y + axis.y },
      colors.racketFrame,
      1,
    );
  }
  sprite.disc(centerSpot, along, side, (radius, column, row) => {
    if (radius > racketStringsRadius) {
      return colors.racketFrame;
    }
    return (column + row) % 2 ? palette.racketStrings : colors.racketStringsLight;
  });
}
