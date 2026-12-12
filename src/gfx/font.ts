import { colors } from '../config/render.js';
import { contextOf, createCanvas, drawingContext, drawInto } from './canvas.js';
import { inLight } from './shade.js';
import { drawBitmap } from './primitives.js';

// 5x7 pixel font: Cyrillic, digits, signs and some Latin letters.
const glyphWidth = 5;
export const glyphHeight = 7;
const advance = glyphWidth + 1;

const fontSource: Record<string, string> = {
  А: '.###.|#...#|#...#|#####|#...#|#...#|#...#',
  Б: '#####|#....|#....|####.|#...#|#...#|####.',
  В: '####.|#...#|#...#|####.|#...#|#...#|####.',
  Г: '#####|#....|#....|#....|#....|#....|#....',
  Д: '.###.|.#.#.|.#.#.|.#.#.|.#.#.|#####|#...#',
  Е: '#####|#....|#....|####.|#....|#....|#####',
  Ж: '#.#.#|#.#.#|.###.|..#..|.###.|#.#.#|#.#.#',
  З: '.###.|#...#|....#|..##.|....#|#...#|.###.',
  И: '#...#|#...#|#..##|#.#.#|##..#|#...#|#...#',
  Й: '..#..|#...#|#..##|#.#.#|##..#|#...#|#...#',
  К: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#',
  Л: '..###|.#..#|.#..#|.#..#|.#..#|.#..#|#...#',
  М: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#',
  Н: '#...#|#...#|#...#|#####|#...#|#...#|#...#',
  О: '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
  П: '#####|#...#|#...#|#...#|#...#|#...#|#...#',
  Р: '####.|#...#|#...#|####.|#....|#....|#....',
  С: '.###.|#...#|#....|#....|#....|#...#|.###.',
  Т: '#####|..#..|..#..|..#..|..#..|..#..|..#..',
  У: '#...#|#...#|#...#|.####|....#|#...#|.###.',
  Ф: '..#..|.###.|#.#.#|#.#.#|#.#.#|.###.|..#..',
  Х: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Ц: '#..#.|#..#.|#..#.|#..#.|#..#.|#####|....#',
  Ч: '#...#|#...#|#...#|.####|....#|....#|....#',
  Ш: '#.#.#|#.#.#|#.#.#|#.#.#|#.#.#|#.#.#|#####',
  Щ: '#.#.#|#.#.#|#.#.#|#.#.#|#.#.#|#####|....#',
  Ъ: '##...|.#...|.#...|.###.|.#..#|.#..#|.###.',
  Ы: '#...#|#...#|#...#|##..#|#.#.#|#.#.#|##..#',
  Ь: '#....|#....|#....|####.|#...#|#...#|####.',
  Э: '.###.|#...#|....#|.####|....#|#...#|.###.',
  Ю: '#..#.|#.#.#|#.#.#|###.#|#.#.#|#.#.#|#..#.',
  Я: '.####|#...#|#...#|.####|..#.#|.#..#|#...#',
  '0': '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.',
  '1': '..#..|.##..|..#..|..#..|..#..|..#..|.###.',
  '2': '.###.|#...#|....#|...#.|..#..|.#...|#####',
  '3': '#####|...#.|..#..|...#.|....#|#...#|.###.',
  '4': '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.',
  '5': '#####|#....|####.|....#|....#|#...#|.###.',
  '6': '..##.|.#...|#....|####.|#...#|#...#|.###.',
  '7': '#####|....#|...#.|..#..|.#...|.#...|.#...',
  '8': '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  '9': '.###.|#...#|#...#|.####|....#|...#.|.##..',
  ':': '.....|..#..|..#..|.....|..#..|..#..|.....',
  '-': '.....|.....|.....|.###.|.....|.....|.....',
  '.': '.....|.....|.....|.....|.....|.....|..#..',
  ',': '.....|.....|.....|.....|.....|..#..|.#...',
  '!': '..#..|..#..|..#..|..#..|..#..|.....|..#..',
  '?': '.###.|#...#|....#|...#.|..#..|.....|..#..',
  '/': '....#|...#.|...#.|..#..|.#...|.#...|#....',
  '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
  '>': '.#...|..#..|...#.|....#|...#.|..#..|.#...',
  '<': '...#.|..#..|.#...|#....|.#...|..#..|...#.',
  '(': '...#.|..#..|.#...|.#...|.#...|..#..|...#.',
  ')': '.#...|..#..|...#.|...#.|...#.|..#..|.#...',
  W: '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#',
  S: '.####|#....|#....|.###.|....#|....#|####.',
  D: '####.|#...#|#...#|#...#|#...#|#...#|####.',
  F: '#####|#....|#....|####.|#....|#....|#....',
  G: '.###.|#...#|#....|#.###|#...#|#...#|.####',
  I: '.###.|..#..|..#..|..#..|..#..|..#..|.###.',
  J: '..###|...#.|...#.|...#.|...#.|#..#.|.##..',
  L: '#....|#....|#....|#....|#....|#....|#####',
  N: '#...#|##..#|##..#|#.#.#|#..##|#..##|#...#',
  Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#',
  R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  V: '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..',
  Z: '#####|....#|...#.|..#..|.#...|#....|#####',
};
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

const font: Record<string, string[]> = {};
for (const key in fontSource) {
  font[key] = fontSource[key].split('|');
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
    const glyph = font[fontAlias[text[index]] ?? text[index]] as string[] | undefined;
    if (!glyph) {
      continue;
    }
    drawBitmap(glyph, color, x + index * advance * scale, y, scale);
  }
}
