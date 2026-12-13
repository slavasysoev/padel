// The drafts of the players' sheets (see src/gfx/character/sheets.ts): every empty cell of a sheet
// is drawn as the game draws the bodies, in the key colors, with its anchors; a cell drawn on is
// kept. New columns go to the end of a sheet.
// Run by `npm run players`, through Vite (scripts/bakePlayers.ts): the game's modules need it.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { characters, type Character } from '../src/config/characters.js';
import { palette as gamePalette, ramps } from '../src/config/palette.js';
import { playerPalettes, type CharacterPalette } from '../src/config/palettes.js';
import { readAseLayers } from '../src/gfx/aseFile.js';
import { alphaByte, opaque, pixelBytes } from '../src/gfx/canvas.js';
import { Fall, upright } from '../src/gfx/character/fall.js';
import { poses } from '../src/gfx/character/poses.js';
import {
  anchorColors,
  FreeArmMode,
  headKey,
  headingsPerDirection,
  keyColors,
  keyOutline,
  sheetDirections,
  SheetLayer,
  sheetParts,
  SheetPart,
  sheetScales,
  SheetSize,
  skidKey,
  stanceKey,
  StepWay,
  stepWayHeadings,
  steppingStrides,
  strideKey,
  swingingArmKey,
  Anchor,
  KeyRole,
  SheetName,
} from '../src/gfx/character/sheets.js';
import { skeletonOf } from '../src/gfx/character/skeleton.js';
import {
  characterParts,
  headDepth,
  torsoDepth,
  PartKind,
  type KindedPart,
} from '../src/gfx/character/sprite.js';
import { litEdge, SpriteCanvas } from '../src/gfx/character/spriteCanvas.js';
import {
  FreeArm,
  HatStyle,
  Mood,
  playerAppearance,
  spriteGrid,
  Stance,
  strideCycle,
  Stride,
  SwingPose,
  type Appearance,
  type CharacterPose,
} from '../src/gfx/character/types.js';
import { add, headingAngle, scaled, type Vector } from '../src/gfx/character/vector.js';
import { View } from '../src/gfx/character/view.js';
import { SwingStyle } from '../src/game/types.js';
import { strokeKeysOf } from '../src/render/players/strokes.js';
import { channelsOf } from '../src/utils/color.js';
import { writeAse } from './aseWrite.js';

const root = resolve(import.meta.dirname, '..');
const manifestPath = resolve(root, 'assets/players/sheets.json');
const sheetPath = (size: SheetSize, sheet: SheetName): string =>
  resolve(root, `assets/players/${size}/${sheet}.ase`);

type Columns = Record<SheetName, string[]>;
type Cell = Record<SheetLayer, Uint8ClampedArray>;

const { width: cellWidth, height: cellHeight } = spriteGrid;

// ——— What the sheets hold ———

/** The poses the strokes go through; the rest are other poses. */
function strokePoses(): Set<SwingPose> {
  const swings = new Set<SwingPose>([
    SwingPose.TweenerBack,
    SwingPose.TweenerHit,
    SwingPose.TweenerFollow,
  ]);
  for (const style of Object.values(SwingStyle)) {
    for (const isBackhand of [false, true]) {
      for (const { swing } of strokeKeysOf(style, isBackhand, 0)) {
        swings.add(swing);
      }
    }
  }
  return swings;
}

const stepWays = Object.values(StepWay);
const strideFrames = Array.from({ length: strideCycle.frames }, (_, frame) => frame);

function wantedColumns(): Columns {
  const strokes = strokePoses();
  const swings = Object.values(SwingPose);
  const strideColumns = (stride: Stride): string[] =>
    stepWays.flatMap((way) => strideFrames.map((frame) => strideKey(stride, way, frame)));
  return {
    legsStances: [...Object.keys(poses.stances).map(stanceKey), ...stepWays.map(skidKey)],
    legsWalk: strideColumns(Stride.Walk),
    legsRun: strideColumns(Stride.Run),
    upperStrokes: swings.filter((swing) => strokes.has(swing)),
    upperOther: swings.filter((swing) => !strokes.has(swing)),
    freeArm: [
      ...Object.values(FreeArmMode),
      ...steppingStrides.flatMap((stride) =>
        strideFrames.map((frame) => swingingArmKey(stride, frame)),
      ),
    ],
    heads: characters.flatMap(({ id }) => Object.values(Mood).map((mood) => headKey(id, mood))),
  };
}

// ——— Drawing a cell ———

const keyColorOf = (role: KeyRole): string => keyColors.get(role)?.color ?? '';
const keyPalette: CharacterPalette = {
  ...playerPalettes[0][0],
  headband: null,
  outline: keyOutline,
};
for (const [role, { color }] of keyColors) {
  if (role !== KeyRole.Hat && role !== KeyRole.Headband) {
    keyPalette[role] = color;
  }
}
const keyRims = new Map([...keyColors.values()].map(({ color, rim }) => [color, rim]));
const rimOf = (color: string): string => keyRims.get(color) ?? litEdge(color);

const standing: CharacterPose = {
  scale: 1,
  heading: 0,
  strideFrame: null,
  stride: Stride.Walk,
  stepHeading: 0,
  swing: SwingPose.Carry,
  swingTo: SwingPose.Carry,
  swingBlend: 0,
  stance: Stance.Stand,
  lean: 0,
  freeArm: FreeArm.Hang,
  mood: Mood.Neutral,
};

type Drawing = {
  pose: Partial<CharacterPose>;
  appearance?: Appearance;
  palette?: CharacterPalette;
  /** The layer a part goes to; null — not drawn. */
  layerOf: (part: KindedPart) => SheetLayer | null;
  anchors: Anchor[];
};

const middle = (first: Vector, second: Vector): Vector => scaled(add(first, second), 1 / 2);

function drawCell(drawing: Drawing, direction: number, scale: number): Cell {
  const appearance = drawing.appearance ?? playerAppearance;
  const characterPalette = drawing.palette ?? keyPalette;
  const pose = {
    ...standing,
    ...drawing.pose,
    scale,
    heading: direction * headingsPerDirection,
  };
  const fall = new Fall(upright);
  const skeleton = skeletonOf(pose, appearance.girth, fall);
  const view = new View(headingAngle(pose.heading), appearance.girth, fall);
  const layerBytes = (layer: SheetLayer): Uint8ClampedArray => {
    const sprite = new SpriteCanvas(scale);
    const parts = characterParts(sprite, characterPalette, appearance, pose, skeleton, view)
      .filter((part) => drawing.layerOf(part) === layer)
      .sort((first, second) => first.depth - second.depth);
    for (const part of parts) {
      part.draw();
    }
    sprite.outline(keyOutline, rimOf);
    return sprite.toBytes();
  };
  const spots: Record<Anchor, Vector> = {
    hip: middle(skeleton.legs[0].root, skeleton.legs[1].root),
    neck: middle(skeleton.arms[0].root, skeleton.arms[1].root),
    freeShoulder: skeleton.arms[0].root,
  };
  const anchors = new Uint8ClampedArray(cellWidth * cellHeight * pixelBytes);
  for (const anchor of drawing.anchors) {
    const { x, y } = view.project(spots[anchor]);
    const column = spriteGrid.originX + Math.floor(x * scale);
    const row = spriteGrid.originY + Math.floor(y * scale);
    anchors.set(
      [...channelsOf(anchorColors[anchor]), opaque],
      (row * cellWidth + column) * pixelBytes,
    );
  }
  return {
    back: layerBytes(SheetLayer.Back),
    front: layerBytes(SheetLayer.Front),
    anchors,
  };
}

const behindTorso = (part: KindedPart): SheetLayer =>
  part.depth < torsoDepth ? SheetLayer.Back : SheetLayer.Front;

function legsDrawing(key: string): Drawing {
  // stance:<stance>, skid:<way> or <stride>:<way>:<frame>.
  const [kind, second, frame] = key.split(':');
  const layerOf = (part: KindedPart): SheetLayer | null =>
    part.kind === PartKind.Leg ? SheetLayer.Back : null;
  const stepHeading = stepWayHeadings[second as StepWay];
  let pose: Partial<CharacterPose> = { stance: second as Stance };
  if (kind === 'skid') {
    pose = { stride: Stride.Skid, strideFrame: 0, stepHeading };
  } else if (kind !== 'stance') {
    pose = { stride: kind as Stride, strideFrame: Number(frame), stepHeading };
  }
  return { pose, layerOf, anchors: [Anchor.Hip] };
}

function upperDrawing(swing: SwingPose): Drawing {
  const hasFreeHand = poses.hands[swing].freeHand !== undefined;
  const upperKinds = new Set<string>([PartKind.Torso, PartKind.RacketArm, PartKind.Held]);
  const anchors: Anchor[] = [Anchor.Hip, Anchor.Neck];
  if (hasFreeHand) {
    upperKinds.add(PartKind.FreeArm);
  } else {
    anchors.push(Anchor.FreeShoulder);
  }
  return {
    pose: { swing, swingTo: swing },
    layerOf: (part) => {
      if (!upperKinds.has(part.kind)) {
        return null;
      }
      return part.depth > headDepth ? SheetLayer.Front : SheetLayer.Back;
    },
    anchors,
  };
}

function freeArmDrawing(key: string): Drawing {
  const [kind, frame] = key.split(':');
  const modes: Record<FreeArmMode, Partial<CharacterPose>> = {
    hang: { swing: SwingPose.Rest, swingTo: SwingPose.Rest },
    up: { swing: SwingPose.Rest, swingTo: SwingPose.Rest, freeArm: FreeArm.Up },
    aside: { swing: SwingPose.Rest, swingTo: SwingPose.Rest, freeArm: FreeArm.Aside },
    across: { swing: SwingPose.Rest, swingTo: SwingPose.Rest, freeArm: FreeArm.Across },
    skid: { stride: Stride.Skid, strideFrame: 0 },
    throat: { stance: Stance.Crouch },
  };
  // <mode> or <stride>:<frame>.
  let pose = modes[kind as FreeArmMode];
  if (frame !== undefined) {
    pose = { stride: kind as Stride, strideFrame: Number(frame) };
  }
  return {
    pose,
    layerOf: (part) => (part.kind === PartKind.FreeArm ? behindTorso(part) : null),
    anchors: [Anchor.FreeShoulder],
  };
}

const charactersById = new Map(characters.map((character) => [character.id, character]));

function headDrawing(key: string): Drawing {
  const [id, mood] = key.split(':');
  const character = charactersById.get(id) as Character;
  return {
    pose: { swing: SwingPose.Rest, swingTo: SwingPose.Rest, mood: mood as Mood },
    appearance: {
      ...playerAppearance,
      hairStyle: character.hairStyle,
      hat: character.cap ? { style: HatStyle.Cap, color: keyColorOf(KeyRole.Hat) } : null,
      hasBeard: character.hasBeard,
      hasGlasses: character.hasGlasses,
    },
    palette: { ...keyPalette, headband: character.headband ? keyColorOf(KeyRole.Headband) : null },
    layerOf: (part) => {
      if (part.kind === PartKind.Head) {
        return SheetLayer.Front;
      }
      return part.kind === PartKind.HairTail ? behindTorso(part) : null;
    },
    anchors: [Anchor.Neck],
  };
}

const drawings: Record<SheetPart, (key: string) => Drawing> = {
  legs: legsDrawing,
  upper: (key) => upperDrawing(key as SwingPose),
  freeArm: freeArmDrawing,
  head: headDrawing,
};

// ——— The sheets ———

const layerNames = Object.values(SheetLayer);

function isCellEmpty(
  layers: Map<string, Uint8ClampedArray>,
  width: number,
  column: number,
  row: number,
): boolean {
  for (const data of layers.values()) {
    for (let y = 0; y < cellHeight; y++) {
      const start = ((row * cellHeight + y) * width + column * cellWidth) * pixelBytes;
      for (let x = 0; x < cellWidth; x++) {
        if (data[start + x * pixelBytes + alphaByte] > 0) {
          return false;
        }
      }
    }
  }
  return true;
}

function putCell(
  layers: Map<string, Uint8ClampedArray>,
  width: number,
  column: number,
  row: number,
  cell: Cell,
): void {
  for (const name of layerNames) {
    const target = layers.get(name) as Uint8ClampedArray;
    for (let y = 0; y < cellHeight; y++) {
      const from = y * cellWidth * pixelBytes;
      const to = ((row * cellHeight + y) * width + column * cellWidth) * pixelBytes;
      target.set(cell[name].subarray(from, from + cellWidth * pixelBytes), to);
    }
  }
}

/** The sheet's layers as in its file, widened to the columns; the layers it lacks are added clear. */
async function loadLayers(
  path: string,
  width: number,
  height: number,
): Promise<Map<string, Uint8ClampedArray>> {
  const layers = new Map<string, Uint8ClampedArray>();
  const kept = existsSync(path) ? await readAseLayers(await readFile(path)) : new Map();
  for (const [name, image] of kept) {
    const data = new Uint8ClampedArray(width * height * pixelBytes);
    const rowBytes = Math.min(image.width, width) * pixelBytes;
    for (let y = 0; y < Math.min(image.height, height); y++) {
      const from = y * image.width * pixelBytes;
      data.set(image.data.subarray(from, from + rowBytes), y * width * pixelBytes);
    }
    layers.set(name, data);
  }
  for (const name of layerNames) {
    if (!layers.has(name)) {
      layers.set(name, new Uint8ClampedArray(width * height * pixelBytes));
    }
  }
  return layers;
}

/** The key colors and their lit edges, the outline, the anchors, then the game's own colors. */
function sheetPalette(): string[] {
  return [
    ...[...keyColors.values()].flatMap(({ color, rim }) => [color, rim]),
    keyOutline,
    ...Object.values(anchorColors),
    ...ramps.flatMap((ramp) => gamePalette[ramp]),
  ];
}

export async function bakePlayers(): Promise<void> {
  let kept: Partial<Columns> = {};
  if (existsSync(manifestPath)) {
    kept = JSON.parse(await readFile(manifestPath, 'utf8')) as Partial<Columns>;
  }
  const wanted = wantedColumns();
  const columns = {} as Columns;
  for (const sheet of Object.values(SheetName)) {
    const old = kept[sheet] ?? [];
    columns[sheet] = [...old, ...wanted[sheet].filter((key) => !old.includes(key))];
  }
  const colors = sheetPalette();
  for (const size of Object.values(SheetSize)) {
    for (const sheet of Object.values(SheetName)) {
      const path = sheetPath(size, sheet);
      const width = columns[sheet].length * cellWidth;
      const height = sheetDirections * cellHeight;
      const layers = await loadLayers(path, width, height);
      const draw = drawings[sheetParts[sheet]];
      let drafts = 0;
      columns[sheet].forEach((key, column) => {
        for (let row = 0; row < sheetDirections; row++) {
          if (isCellEmpty(layers, width, column, row)) {
            putCell(layers, width, column, row, drawCell(draw(key), row, sheetScales[size]));
            drafts++;
          }
        }
      });
      if (drafts > 0) {
        await mkdir(dirname(path), { recursive: true });
        await writeFile(
          path,
          writeAse({
            width,
            height,
            grid: { width: cellWidth, height: cellHeight },
            palette: colors,
            layers: [...layers].map(([name, data]) => ({ name, data })),
          }),
        );
      }
      console.log(`${size}/${sheet}: ${drafts} drafts`);
    }
  }
  await writeFile(manifestPath, `${JSON.stringify(columns, null, 2)}\n`);
}
