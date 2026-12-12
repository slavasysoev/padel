import fontUrl from '../../assets/font.ase?url';
import { colors } from '../config/render.js';
import { contextOf, createCanvas, drawingContext, drawInto } from './canvas.js';
import { inLight } from './shade.js';
import { drawBitmap } from './primitives.js';
import { aseLayers, rowsOf } from './pictures.js';

// 5x7 pixel font: Cyrillic, digits, signs and some Latin letters.
const glyphWidth = 5;
export const glyphHeight = 7;
const advance = glyphWidth + 1;

/** The artist's sheet of glyphs in assets/font.ase: a row of them, `advance` pixels apart, in this order. */
const fontSheet = aseLayers(fontUrl)('font');
const glyphOrder = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ0123456789:-.,!?/+><()WSDFGIJLNQRUVYZ';
const fontAlias: Record<string, string> = {
  A: 'А',
  B: 'В',
  C: 'С',
  E: 'Е',
  H: 'Н',
  K: 'К',
  M: 'М',
  O: 'О',
  P: 'Р',
  T: 'Т',
  X: 'Х',
  Ё: 'Е',
};

/** Each glyph's rows of '#' and '.': cut from the sheet the first time text is drawn, loaded. */
let font: Map<string, string[]> | null = null;

function glyphOf(char: string): string[] | undefined {
  if (!font) {
    const rows = rowsOf(fontSheet);
    font = new Map(
      Array.from({ length: glyphOrder.length }, (_, index) => [
        glyphOrder[index],
        rows.map((row) => row.slice(index * advance, index * advance + glyphWidth)),
      ]),
    );
  }
  return font.get(fontAlias[char] ?? char);
}

export const Align = {
  Left: 'left',
  Center: 'center',
  Right: 'right',
} as const;
export type Align = (typeof Align)[keyof typeof Align];

export function textWidth(text: string, scale = 1): number {
  return text.length * advance * scale - scale;
}

export function drawText(
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
  align: Align = Align.Left,
  shadow = true,
): void {
  const upper = text.toUpperCase();
  let startX = x;
  if (align === Align.Center) {
    startX = x - Math.floor(textWidth(upper, scale) / 2);
  } else if (align === Align.Right) {
    startX = x - textWidth(upper, scale);
  }
  drawingContext.drawImage(
    lineSprite(upper, inLight(color), scale, shadow),
    Math.round(startX),
    Math.round(y),
  );
}

/**
 * Lines of text baked into canvases with their shadow: text is drawn every frame, and pixel by
 * pixel that is too slow. Changing lines (a score, a timer) would pile up: past
 * `maxLineSprites` the cache starts over.
 */
const lineSprites = new Map<string, HTMLCanvasElement>();
const maxLineSprites = 300;

function lineSprite(
  text: string,
  color: string,
  scale: number,
  shadow: boolean,
): HTMLCanvasElement {
  const key = `${text}|${color}|${scale}|${shadow}`;
  let sprite = lineSprites.get(key);
  if (!sprite) {
    if (lineSprites.size >= maxLineSprites) {
      lineSprites.clear();
    }
    const shadowOffset = shadow ? scale : 0;
    sprite = createCanvas(
      Math.max(1, textWidth(text, scale) + shadowOffset),
      glyphHeight * scale + shadowOffset,
    );
    drawInto(contextOf(sprite), () => {
      if (shadow) {
        drawTextRaw(text, scale, scale, colors.textShadow, scale);
      }
      drawTextRaw(text, 0, 0, color, scale);
    });
    lineSprites.set(key, sprite);
  }
  return sprite;
}

function drawTextRaw(text: string, x: number, y: number, color: string, scale: number): void {
  for (let index = 0; index < text.length; index++) {
    const glyph = glyphOf(text[index]);
    if (!glyph) {
      continue;
    }
    drawBitmap(glyph, color, x + index * advance * scale, y, scale);
  }
}
