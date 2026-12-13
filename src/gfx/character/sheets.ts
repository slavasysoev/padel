// The players drawn by hand: LibreSprite sheets in assets/players/<size>/, a sheet for a part of the
// body, a cell of it the sprite grid. A sheet's rows are the directions the body faces, its columns
// are listed in assets/players/sheets.json. The parts are drawn in the key colors, which the game
// turns into the player's own, and are put together where their anchors meet.
// scripts/bakePlayers.ts prints drafts into the empty cells.
import keySource from '../../../assets/palettes/players.gpl?raw';
import type { CharacterPalette } from '../../config/palettes.js';
import { parseGimpPalette } from '../../utils/color.js';
import { headingSteps, quarterTurn, Stride } from './types.js';

/** The body faces one of this many ways in the sheets, a row each: every other heading. */
export const sheetDirections = 8;
export const headingsPerDirection = headingSteps / sheetDirections;

/** A set of sheets for each size: the near team's players, and the far team's, smaller. */
export const SheetSize = { Near: 'near', Far: 'far' } as const;
export type SheetSize = (typeof SheetSize)[keyof typeof SheetSize];
export const sheetScales: Record<SheetSize, number> = { near: 1, far: 0.8 };

/**
 * The parts, put together in this order of their layers: a ponytail behind the body, the legs, the
 * free arm behind the body, the upper body behind the head, the head, the upper body in front of
 * it, the free arm in front of the body.
 */
export const SheetPart = {
  Legs: 'legs',
  Upper: 'upper',
  FreeArm: 'freeArm',
  Head: 'head',
} as const;
export type SheetPart = (typeof SheetPart)[keyof typeof SheetPart];
export const SheetLayer = { Back: 'back', Front: 'front', Anchors: 'anchors' } as const;
export type SheetLayer = (typeof SheetLayer)[keyof typeof SheetLayer];
export const layerOrder: readonly { part: SheetPart; layer: SheetLayer }[] = [
  { part: SheetPart.Head, layer: SheetLayer.Back },
  { part: SheetPart.Legs, layer: SheetLayer.Back },
  { part: SheetPart.FreeArm, layer: SheetLayer.Back },
  { part: SheetPart.Upper, layer: SheetLayer.Back },
  { part: SheetPart.Head, layer: SheetLayer.Front },
  { part: SheetPart.Upper, layer: SheetLayer.Front },
  { part: SheetPart.FreeArm, layer: SheetLayer.Front },
];

/** The sheets, each of one part. */
export const SheetName = {
  LegsStances: 'legsStances',
  LegsWalk: 'legsWalk',
  LegsRun: 'legsRun',
  UpperStrokes: 'upperStrokes',
  UpperOther: 'upperOther',
  FreeArm: 'freeArm',
  Heads: 'heads',
} as const;
export type SheetName = (typeof SheetName)[keyof typeof SheetName];
export const sheetParts: Record<SheetName, SheetPart> = {
  legsStances: SheetPart.Legs,
  legsWalk: SheetPart.Legs,
  legsRun: SheetPart.Legs,
  upperStrokes: SheetPart.Upper,
  upperOther: SheetPart.Upper,
  freeArm: SheetPart.FreeArm,
  heads: SheetPart.Head,
};

/** The key colors: assets/palettes/players.gpl, which the sheets are drawn with in LibreSprite. */
const keys = parseGimpPalette(keySource);

/**
 * Where the parts join, a pixel of its color on the anchors layer: the legs and the upper body at
 * the middle of the hips, the upper body and the head at the neck, the upper body and the free arm
 * at its shoulder.
 */
export const Anchor = { Hip: 'hip', Neck: 'neck', FreeShoulder: 'freeShoulder' } as const;
export type Anchor = (typeof Anchor)[keyof typeof Anchor];
export const anchorColors: Record<Anchor, string> = {
  hip: keys.hip[0],
  neck: keys.neck[0],
  freeShoulder: keys.freeShoulder[0],
};

/** What a key color stands for: a color of the player's palette, or of their hat. */
export const KeyRole = {
  Hair: 'hair',
  HairLight: 'hairLight',
  Skin: 'skin',
  SkinShade: 'skinShade',
  SkinLight: 'skinLight',
  Shirt: 'shirt',
  ShirtLight: 'shirtLight',
  ShirtShade: 'shirtShade',
  Shorts: 'shorts',
  ShortsShade: 'shortsShade',
  Shoes: 'shoes',
  ShoesShade: 'shoesShade',
  Socks: 'socks',
  Headband: 'headband',
  RacketStrings: 'racketStrings',
  Hat: 'hat',
} as const satisfies Record<string, Exclude<keyof CharacterPalette, 'outline'> | 'hat'>;
export type KeyRole = (typeof KeyRole)[keyof typeof KeyRole];

/**
 * The key colors, none of the game's palette, each with its lit edge: close to a player's own, so
 * that the sheets look like players. The outline has no lit edge.
 */
export const keyColors: ReadonlyMap<KeyRole, { color: string; rim: string }> = new Map(
  Object.values(KeyRole).map((role) => [role, { color: keys[role][0], rim: keys[role][1] }]),
);
export const keyOutline = keys.outline[0];

/** The ways the legs step, relative to the body: the diagonal steps are taken as the nearest. */
export const StepWay = { Forward: 'forward', Right: 'right', Back: 'back', Left: 'left' } as const;
export type StepWay = (typeof StepWay)[keyof typeof StepWay];
export const stepWayHeadings: Record<StepWay, number> = {
  forward: 0,
  right: quarterTurn,
  back: headingSteps / 2,
  left: headingSteps - quarterTurn,
};

/** A cell of the legs: standing in a stance, skidding, or a frame of a stride. */
export const stanceKey = (stance: string): string => `stance:${stance}`;
export const skidKey = (way: StepWay): string => `skid:${way}`;
export const strideKey = (stride: Stride, way: StepWay, frame: number): string =>
  `${stride}:${way}:${frame}`;

/**
 * The free arm of a pose that doesn't place the free hand itself: hanging, raised, out to its own
 * side or across, out for balance in a skid, on the racket's throat in the ready position, or a
 * frame of its swing in a stride.
 */
export const FreeArmMode = {
  Hang: 'hang',
  Up: 'up',
  Aside: 'aside',
  Across: 'across',
  Skid: 'skid',
  Throat: 'throat',
} as const;
export type FreeArmMode = (typeof FreeArmMode)[keyof typeof FreeArmMode];
export const swingingArmKey = (stride: Stride, frame: number): string => `${stride}:${frame}`;
export const steppingStrides = [Stride.Walk, Stride.Run] as const;

/** A cell of the heads: a character's head in a mood. */
export const headKey = (character: string, mood: string): string => `${character}:${mood}`;
