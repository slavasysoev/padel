// Writes LibreSprite's .ase files, as src/gfx/aseFile.ts reads them: one frame of RGBA layers, the
// grid set to the cells, the palette to draw with.
// The format: https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md
import { deflateSync } from 'node:zlib';
import { alphaByte, byteMask, opaque, pixelBytes } from '../src/gfx/canvas.js';
import { channelsOf } from '../src/utils/color.js';

/** A layer's pixels: red, green, blue and alpha bytes, row by row, the sprite's size. */
export type AseLayer = { name: string; data: Uint8ClampedArray };
export type AseSprite = {
  width: number;
  height: number;
  grid: { width: number; height: number };
  /** '#rrggbb' colors. */
  palette: readonly string[];
  layers: readonly AseLayer[];
};

const magic = { file: 0xa5e0, frame: 0xf1fa };
const chunkTypes = { oldPalette: 0x0004, layer: 0x2004, cel: 0x2005, palette: 0x2019 };
const rgbaDepth = 32;
const frameDuration = 100;
const headerSize = 128;
const frameHeaderSize = 16;
/** Layers are visible and editable; their opacity is valid. */
const layerFlags = 3;
const headerFlags = 1;
const compressedCel = 2;

/** Little-endian bytes, appended. */
class Bytes {
  private readonly parts: number[] = [];

  byte(value: number): this {
    this.parts.push(value & byteMask);
    return this;
  }

  word(value: number): this {
    return this.byte(value).byte(value >> 8);
  }

  dword(value: number): this {
    return this.word(value & 0xffff).word(value >>> 16);
  }

  zeros(count: number): this {
    for (let index = 0; index < count; index++) {
      this.byte(0);
    }
    return this;
  }

  string(text: string): this {
    const encoded = new TextEncoder().encode(text);
    this.word(encoded.length);
    return this.bytes(encoded);
  }

  bytes(values: Uint8Array): this {
    for (const value of values) {
      this.parts.push(value);
    }
    return this;
  }

  get length(): number {
    return this.parts.length;
  }

  toArray(): Uint8Array {
    return Uint8Array.from(this.parts);
  }
}

function chunk(type: number, body: Bytes): Bytes {
  return new Bytes()
    .dword(body.length + 6)
    .word(type)
    .bytes(body.toArray());
}

function oldPaletteChunk(colors: readonly string[]): Bytes {
  const body = new Bytes().word(1).byte(0).byte(colors.length);
  for (const color of colors) {
    const [red, green, blue] = channelsOf(color);
    body.byte(red).byte(green).byte(blue);
  }
  return chunk(chunkTypes.oldPalette, body);
}

function paletteChunk(colors: readonly string[]): Bytes {
  const body = new Bytes()
    .dword(colors.length)
    .dword(0)
    .dword(colors.length - 1)
    .zeros(8);
  for (const color of colors) {
    const [red, green, blue] = channelsOf(color);
    body.word(0).byte(red).byte(green).byte(blue).byte(opaque);
  }
  return chunk(chunkTypes.palette, body);
}

function layerChunk(name: string): Bytes {
  const body = new Bytes().word(layerFlags).word(0).word(0).word(0).word(0).word(0);
  body.byte(opaque).zeros(3).string(name);
  return chunk(chunkTypes.layer, body);
}

/** The layer's drawn pixels, cut to the smallest box holding them; null — nothing is drawn. */
function celChunk(index: number, layer: AseLayer, width: number, height: number): Bytes | null {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (layer.data[(y * width + x) * pixelBytes + alphaByte] > 0) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }
  if (right < 0) {
    return null;
  }
  const celWidth = right - left + 1;
  const celHeight = bottom - top + 1;
  const pixels = new Uint8Array(celWidth * celHeight * pixelBytes);
  for (let row = 0; row < celHeight; row++) {
    const from = ((top + row) * width + left) * pixelBytes;
    pixels.set(
      layer.data.subarray(from, from + celWidth * pixelBytes),
      row * celWidth * pixelBytes,
    );
  }
  const body = new Bytes().word(index).word(left).word(top).byte(opaque).word(compressedCel);
  body.word(0).zeros(5).word(celWidth).word(celHeight).bytes(deflateSync(pixels));
  return chunk(chunkTypes.cel, body);
}

export function writeAse(sprite: AseSprite): Uint8Array {
  const { width, height, grid, palette, layers } = sprite;
  const chunks = [
    oldPaletteChunk(palette),
    paletteChunk(palette),
    ...layers.map(({ name }) => layerChunk(name)),
    ...layers.flatMap((layer, index) => celChunk(index, layer, width, height) ?? []),
  ];
  const frameBody = new Bytes();
  for (const part of chunks) {
    frameBody.bytes(part.toArray());
  }
  const frame = new Bytes()
    .dword(frameHeaderSize + frameBody.length)
    .word(magic.frame)
    .word(Math.min(chunks.length, 0xffff))
    .word(frameDuration)
    .zeros(2)
    .dword(chunks.length)
    .bytes(frameBody.toArray());
  const header = new Bytes()
    .dword(headerSize + frame.length)
    .word(magic.file)
    .word(1)
    .word(width)
    .word(height)
    .word(rgbaDepth)
    .dword(headerFlags)
    .word(frameDuration)
    .dword(0)
    .dword(0)
    .byte(0)
    .zeros(3)
    .word(palette.length)
    .byte(1)
    .byte(1)
    .word(0)
    .word(0)
    .word(grid.width)
    .word(grid.height);
  header.zeros(headerSize - header.length);
  const file = new Uint8Array(header.length + frame.length);
  file.set(header.toArray());
  file.set(frame.toArray(), header.length);
  return file;
}
