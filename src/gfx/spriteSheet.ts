// Sprite sheets: several sprites packed side by side into one image, without the empty margins
// around them. Packing needs no canvas, so a worker can do it.
import { putPixels, createCanvas, drawingContext, pixelBytes } from './canvas.js';
import { imageInLight } from './shade.js';

/** The part of a sprite that is not empty, pixels from its top left corner. */
type Crop = { left: number; top: number; width: number; height: number };

/** Where a sprite's crop lies in the sheet, pixels from the sheet's left edge; all are at its top. */
export type SheetEntry = Crop & { x: number };

/** A sprite to pack: its name in the sheet, size and RGBA bytes, row by row. */
export type SheetSprite = { name: string; width: number; height: number; bytes: Uint8ClampedArray };

/** A packed sheet: its size, where each sprite lies, and its RGBA bytes. */
export type PackedSheet = {
  width: number;
  height: number;
  sprites: Record<string, SheetEntry>;
  bytes: Uint8ClampedArray<ArrayBuffer>;
};

export type SpriteSheet = { image: HTMLCanvasElement; sprites: Record<string, SheetEntry> };

function cropOf(sprite: SheetSprite): Crop {
  let left = sprite.width;
  let right = 0;
  let top = sprite.height;
  let bottom = 0;
  for (let y = 0; y < sprite.height; y++) {
    for (let x = 0; x < sprite.width; x++) {
      const alpha = sprite.bytes[(y * sprite.width + x + 1) * pixelBytes - 1];
      if (alpha > 0) {
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
    }
  }
  return { left, top, width: right - left, height: bottom - top };
}

/** Packs the sprites, cropped, in one row, left to right in their order. */
export function packSheet(sprites: SheetSprite[]): PackedSheet {
  const entries: Record<string, SheetEntry> = {};
  let width = 0;
  for (const sprite of sprites) {
    if (sprite.name in entries) {
      throw new Error(`sprite ${sprite.name} is packed twice`);
    }
    const crop = cropOf(sprite);
    entries[sprite.name] = { ...crop, x: width };
    width += crop.width;
  }
  const height = Math.max(...Object.values(entries).map((entry) => entry.height));
  const bytes = new Uint8ClampedArray(width * height * pixelBytes);
  for (const sprite of sprites) {
    const entry = entries[sprite.name];
    for (let row = 0; row < entry.height; row++) {
      const start = ((entry.top + row) * sprite.width + entry.left) * pixelBytes;
      bytes.set(
        sprite.bytes.subarray(start, start + entry.width * pixelBytes),
        (row * width + entry.x) * pixelBytes,
      );
    }
  }
  return { width, height, sprites: entries, bytes };
}

/** The packed sheet as an image to draw from. */
export function sheetOf(packed: PackedSheet): SpriteSheet {
  const image = createCanvas(packed.width, packed.height);
  putPixels(image, new ImageData(packed.bytes, packed.width, packed.height));
  return { image, sprites: packed.sprites };
}

/** Draws the sheet's sprite with its top left corner, before the cropping, at (x, y). */
export function drawSheetSprite(sheet: SpriteSheet, name: string, x: number, y: number): void {
  const entry = sheet.sprites[name] as SheetEntry | undefined;
  if (!entry) {
    throw new Error(`no sprite ${name} in the sheet`);
  }
  drawingContext.drawImage(
    imageInLight(sheet.image),
    entry.x,
    0,
    entry.width,
    entry.height,
    x + entry.left,
    y + entry.top,
    entry.width,
    entry.height,
  );
}
