// Sprite sheets: many sprites packed into one image, baked ahead by a script (see
// scripts/sprites.mjs) and loaded before the game starts, so that nothing is built at load time.
import { drawingContext, pixelBytes } from './canvas.js';

/** Where a sprite lies in the sheet, pixels. */
export type SheetEntry = { x: number; y: number; width: number; height: number };

/** A sprite to pack: its name in the sheet, size and RGBA bytes, row by row. */
export type SheetSprite = { name: string; width: number; height: number; bytes: Uint8ClampedArray };

/** The sheet's index, kept beside its image. */
export type SheetIndex = { width: number; height: number; sprites: Record<string, SheetEntry> };

/** A packed sheet: its index and RGBA bytes. */
export type PackedSheet = { index: SheetIndex; bytes: Uint8ClampedArray };

export type SpriteSheet = { image: HTMLImageElement; sprites: Record<string, SheetEntry> };

const sheetWidth = 2048;

/** Packs the sprites in rows, left to right in their order: the same sprites give the same sheet. */
export function packSheet(sprites: SheetSprite[]): PackedSheet {
  const entries: Record<string, SheetEntry> = {};
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  for (const sprite of sprites) {
    if (sprite.name in entries) {
      throw new Error(`sprite ${sprite.name} is packed twice`);
    }
    if (x + sprite.width > sheetWidth) {
      x = 0;
      y += rowHeight;
      rowHeight = 0;
    }
    entries[sprite.name] = { x, y, width: sprite.width, height: sprite.height };
    x += sprite.width;
    rowHeight = Math.max(rowHeight, sprite.height);
  }
  const height = y + rowHeight;
  const bytes = new Uint8ClampedArray(sheetWidth * height * pixelBytes);
  for (const sprite of sprites) {
    const entry = entries[sprite.name];
    const rowBytes = sprite.width * pixelBytes;
    for (let row = 0; row < sprite.height; row++) {
      bytes.set(
        sprite.bytes.subarray(row * rowBytes, (row + 1) * rowBytes),
        ((entry.y + row) * sheetWidth + entry.x) * pixelBytes,
      );
    }
  }
  return { index: { width: sheetWidth, height, sprites: entries }, bytes };
}

/** Loads `path`.png and its index `path`.json. */
export async function loadSpriteSheet(path: string): Promise<SpriteSheet> {
  const image = new Image();
  image.src = `${path}.png`;
  const [index] = await Promise.all([
    fetch(`${path}.json`).then((response): Promise<unknown> => response.json()),
    image.decode(),
  ]);
  if (!isSheetIndex(index)) {
    throw new Error(`${path}.json is not a sprite sheet index`);
  }
  return { image, sprites: index.sprites };
}

function isSheetIndex(value: unknown): value is SheetIndex {
  return typeof value === 'object' && value !== null && 'sprites' in value;
}

/** Draws the sheet's sprite with its top left corner at (x, y). */
export function drawSheetSprite(sheet: SpriteSheet, name: string, x: number, y: number): void {
  const entry = sheet.sprites[name] as SheetEntry | undefined;
  if (!entry) {
    throw new Error(`no sprite ${name} in the sheet ${sheet.image.src}: run npm run sprites`);
  }
  drawingContext.drawImage(
    sheet.image,
    entry.x,
    entry.y,
    entry.width,
    entry.height,
    x,
    y,
    entry.width,
    entry.height,
  );
}
