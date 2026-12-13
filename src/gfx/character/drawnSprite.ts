// The players' sprites from the sheets drawn by hand (see sheets.ts): a cell of each part, put
// together where their anchors meet, the key colors turned into the player's own. Cached per look
// and per cells, as the drawn sprites are.
import manifest from '../../../assets/players/sheets.json';
import type { CharacterPalette } from '../../config/palettes.js';
import { channelsOf } from '../../utils/color.js';
import { alphaByte, byteBits, createCanvas, pixelBytes, pixelsOf, putPixels } from '../canvas.js';
import { aseLayers } from '../pictures.js';
import { poses } from './poses.js';
import { isForwardStep } from './skeleton.js';
import {
  anchorColors,
  FreeArmMode,
  headingsPerDirection,
  headKey,
  keyColors,
  keyOutline,
  layerOrder,
  sheetDirections,
  SheetLayer,
  SheetPart,
  sheetParts,
  SheetSize,
  skidKey,
  stanceKey,
  StepWay,
  strideKey,
  swingingArmKey,
  Anchor,
  KeyRole,
  SheetName,
} from './sheets.js';
import { litEdge } from './spriteCanvas.js';
import {
  FreeArm,
  headingSteps,
  quarterTurn,
  spriteGrid,
  Stance,
  Stride,
  SwingPose,
  type CharacterPose,
} from './types.js';
import { headingAngle } from './vector.js';
import type { Position } from '../../utils/geometry.js';
import { modulo } from '../../utils/math.js';

/** How a player looks in the sheets: their character's head, their colors. */
export type DrawnLook = { character: string; palette: CharacterPalette; hat: string | null };

const urls = import.meta.glob<string>('../../../assets/players/*/*.ase', {
  query: '?url',
  import: 'default',
  eager: true,
});
const columns: Record<SheetName, string[]> = manifest;

type SheetLayers = Record<SheetLayer, HTMLCanvasElement>;

function sheetLayers(size: SheetSize, name: SheetName): SheetLayers {
  const layerOf = aseLayers(urls[`../../../assets/players/${size}/${name}.ase`]);
  return {
    back: layerOf(SheetLayer.Back),
    front: layerOf(SheetLayer.Front),
    anchors: layerOf(SheetLayer.Anchors),
  };
}

type Place = { column: number; sheet: Record<SheetSize, SheetLayers> };
/** Each part's cells by their key: the column, and the sheet of each size. */
const places = new Map<SheetPart, Map<string, Place>>();
for (const name of Object.values(SheetName)) {
  const part = sheetParts[name];
  const sheet = { near: sheetLayers(SheetSize.Near, name), far: sheetLayers(SheetSize.Far, name) };
  const keys = places.get(part) ?? new Map<string, Place>();
  columns[name].forEach((key, column) => keys.set(key, { column, sheet }));
  places.set(part, keys);
}

// ——— Cells ———

type Cell = {
  back: Uint8ClampedArray;
  front: Uint8ClampedArray;
  anchors: Partial<Record<Anchor, Position>>;
};

const cellBytes = spriteGrid.width * spriteGrid.height * pixelBytes;
const cells = new Map<string, Cell | null>();
/** A color's channels as one number, to look it up. */
const packed = (red: number, green: number, blue: number): number =>
  (((red << byteBits) | green) << byteBits) | blue;
function packedOf(color: string): number {
  const [red, green, blue] = channelsOf(color);
  return packed(red, green, blue);
}
const anchorOfColor = new Map(
  Object.values(Anchor).map((anchor) => [packedOf(anchorColors[anchor]), anchor]),
);

function cutCell(layer: HTMLCanvasElement, column: number, row: number): Uint8ClampedArray {
  const { data, width } = pixelsOf(layer);
  const cut = new Uint8ClampedArray(cellBytes);
  for (let y = 0; y < spriteGrid.height; y++) {
    const from = ((row * spriteGrid.height + y) * width + column * spriteGrid.width) * pixelBytes;
    cut.set(
      data.subarray(from, from + spriteGrid.width * pixelBytes),
      y * spriteGrid.width * pixelBytes,
    );
  }
  return cut;
}

/** The part's cell of `key` facing `direction`; null — the sheets have none. */
function cellOf(size: SheetSize, part: SheetPart, key: string, direction: number): Cell | null {
  const id = `${size}|${part}|${key}|${direction}`;
  let cell = cells.get(id);
  if (cell === undefined) {
    const place = places.get(part)?.get(key);
    cell = null;
    if (place) {
      const layers = place.sheet[size];
      const anchorPixels = cutCell(layers.anchors, place.column, direction);
      const anchors: Partial<Record<Anchor, Position>> = {};
      for (let index = 0; index < cellBytes; index += pixelBytes) {
        const anchor =
          anchorPixels[index + alphaByte] > 0 &&
          anchorOfColor.get(
            packed(anchorPixels[index], anchorPixels[index + 1], anchorPixels[index + 2]),
          );
        if (anchor) {
          const pixel = index / pixelBytes;
          anchors[anchor] = {
            x: pixel % spriteGrid.width,
            y: Math.floor(pixel / spriteGrid.width),
          };
        }
      }
      cell = {
        back: cutCell(layers.back, place.column, direction),
        front: cutCell(layers.front, place.column, direction),
        anchors,
      };
    }
    cells.set(id, cell);
  }
  return cell;
}

// ——— Which cells a pose shows ———

function directionOf(heading: number): number {
  return modulo(Math.round(heading / headingsPerDirection), sheetDirections);
}

function stepWayOf(stepHeading: number): StepWay {
  if (stepHeading === quarterTurn) {
    return StepWay.Right;
  }
  if (stepHeading === headingSteps - quarterTurn) {
    return StepWay.Left;
  }
  return isForwardStep(stepHeading) ? StepWay.Forward : StepWay.Back;
}

function legsKeyOf(pose: CharacterPose): string {
  if (pose.strideFrame === null) {
    return stanceKey(pose.stance);
  }
  const way = stepWayOf(pose.stepHeading);
  if (pose.stride === Stride.Skid) {
    return skidKey(way);
  }
  return strideKey(pose.stride, way, pose.strideFrame);
}

/** The pose blended into is shown from halfway: the sheets have only the key poses. */
function shownSwingOf(pose: CharacterPose): SwingPose {
  const halfway = 0.5;
  return pose.swingBlend >= halfway ? pose.swingTo : pose.swing;
}

const raisedArms: Partial<Record<FreeArm, FreeArmMode>> = {
  up: FreeArmMode.Up,
  aside: FreeArmMode.Aside,
  across: FreeArmMode.Across,
};

/** The free arm of a pose that doesn't place the free hand, as skeleton.ts places it; null — the pose does. */
function freeArmKeyOf(pose: CharacterPose, swing: SwingPose): string | null {
  if (poses.hands[swing].freeHand) {
    return null;
  }
  const mode = raisedArms[pose.freeArm];
  if (mode) {
    return mode;
  }
  if (pose.strideFrame !== null) {
    if (pose.stride === Stride.Skid) {
      return FreeArmMode.Skid;
    }
    const way = stepWayOf(pose.stepHeading);
    const isShuffle = way === StepWay.Right || way === StepWay.Left;
    if (!isShuffle && pose.freeArm === FreeArm.Hang) {
      return swingingArmKey(pose.stride, pose.strideFrame);
    }
  }
  if (pose.stance === Stance.Crouch && swing === SwingPose.Carry) {
    return FreeArmMode.Throat;
  }
  return FreeArmMode.Hang;
}

// ——— Putting them together ———

/** The key colors as the look's own: packed RGB to RGB; null — clear. */
function recoloringOf(look: DrawnLook): Map<number, readonly number[] | null> {
  const recoloring = new Map<number, readonly number[] | null>();
  const put = (from: string, to: string | null): void => {
    recoloring.set(packedOf(from), to ? channelsOf(to) : null);
  };
  for (const [role, key] of keyColors) {
    const color = role === KeyRole.Hat ? look.hat : look.palette[role];
    put(key.color, color);
    put(key.rim, color && litEdge(color));
  }
  put(keyOutline, look.palette.outline);
  return recoloring;
}

function paste(
  target: Uint8ClampedArray,
  pixels: Uint8ClampedArray,
  offset: Position,
  recoloring: Map<number, readonly number[] | null>,
): void {
  for (let y = 0; y < spriteGrid.height; y++) {
    const targetY = y + offset.y;
    if (targetY < 0 || targetY >= spriteGrid.height) {
      continue;
    }
    for (let x = 0; x < spriteGrid.width; x++) {
      const targetX = x + offset.x;
      const from = (y * spriteGrid.width + x) * pixelBytes;
      if (targetX < 0 || targetX >= spriteGrid.width || pixels[from + alphaByte] === 0) {
        continue;
      }
      const to = (targetY * spriteGrid.width + targetX) * pixelBytes;
      const color = recoloring.get(packed(pixels[from], pixels[from + 1], pixels[from + 2]));
      if (color === null) {
        continue;
      }
      target.set(color ?? pixels.subarray(from, from + alphaByte), to);
      target[to + alphaByte] = pixels[from + alphaByte];
    }
  }
}

/** Where a part goes for its anchor to meet the same anchor of another, put at `at`. */
function joined(at: Position, onto: Cell, part: Cell, anchor: Anchor): Position {
  const target = onto.anchors[anchor];
  const own = part.anchors[anchor];
  if (!target || !own) {
    return at;
  }
  return { x: at.x + target.x - own.x, y: at.y + target.y - own.y };
}

const looks = new WeakMap<
  DrawnLook,
  { recoloring: Map<number, readonly number[] | null>; sprites: Map<string, HTMLCanvasElement> }
>();
/** Sprites kept per look: the least recently drawn go. */
const cachedSpritesPerLook = 400;

/** The player in `pose`, from the sheets of `size`; null — the sheets lack a part of it. */
export function drawnSprite(
  look: DrawnLook,
  pose: CharacterPose,
  size: SheetSize,
): HTMLCanvasElement | null {
  const direction = directionOf(pose.heading);
  const headDirection = directionOf(pose.heading + (pose.headYaw ?? 0) / headingAngle(1));
  const swing = shownSwingOf(pose);
  const legs = cellOf(size, SheetPart.Legs, legsKeyOf(pose), direction);
  const upper = cellOf(size, SheetPart.Upper, swing, direction);
  const head = cellOf(size, SheetPart.Head, headKey(look.character, pose.mood), headDirection);
  const freeArmKey = freeArmKeyOf(pose, swing);
  const freeArm =
    freeArmKey === null ? null : cellOf(size, SheetPart.FreeArm, freeArmKey, direction);
  if (!legs || !upper || !head || (freeArmKey !== null && !freeArm)) {
    return null;
  }
  let kept = looks.get(look);
  if (!kept) {
    kept = { recoloring: recoloringOf(look), sprites: new Map() };
    looks.set(look, kept);
  }
  const id = [size, direction, headDirection, legsKeyOf(pose), swing, freeArmKey, pose.mood].join(
    '|',
  );
  let sprite = kept.sprites.get(id);
  if (sprite) {
    // Moved to the end: the first one is the least recently drawn.
    kept.sprites.delete(id);
  } else {
    const upperAt = joined({ x: 0, y: 0 }, legs, upper, Anchor.Hip);
    const at: Record<SheetPart, Position> = {
      legs: { x: 0, y: 0 },
      upper: upperAt,
      head: joined(upperAt, upper, head, Anchor.Neck),
      freeArm: freeArm ? joined(upperAt, upper, freeArm, Anchor.FreeShoulder) : upperAt,
    };
    const shown: Record<SheetPart, Cell | null> = { legs, upper, head, freeArm };
    const pixels = new Uint8ClampedArray(cellBytes);
    for (const { part, layer } of layerOrder) {
      const cell = shown[part];
      if (cell && layer !== SheetLayer.Anchors) {
        paste(pixels, cell[layer], at[part], kept.recoloring);
      }
    }
    sprite = createCanvas(spriteGrid.width, spriteGrid.height);
    putPixels(sprite, new ImageData(pixels, spriteGrid.width, spriteGrid.height));
  }
  kept.sprites.set(id, sprite);
  const oldest = kept.sprites.keys().next();
  if (kept.sprites.size > cachedSpritesPerLook && !oldest.done) {
    kept.sprites.delete(oldest.value);
  }
  return sprite;
}
