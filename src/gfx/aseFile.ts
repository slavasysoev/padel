// The artist's files: LibreSprite's own format, .ase (Aseprite's), read for the layers of its first
// frame, each an RGBA image the size of the sprite. Only sprites in RGB color mode are read.
// The format: https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md

import { alphaByte, opaque, pixelBytes } from './canvas.js';

/** A layer's pixels: red, green, blue and alpha bytes, row by row. */
export type LayerImage = { width: number; height: number; data: Uint8ClampedArray };

const header = { size: 128, magic: 0xa5e0, magicAt: 4, widthAt: 8, heightAt: 10, depthAt: 12 };
const frameHeader = { size: 16, magic: 0xf1fa, magicAt: 4, oldChunksAt: 6, chunksAt: 12 };
const chunkHeader = { size: 6, typeAt: 4 };
const chunkTypes = { layer: 0x2004, cel: 0x2005 };
/** A layer chunk: its kind (an image, not a group), its opacity and its name. */
const layerChunk = { typeAt: 2, opacityAt: 12, nameAt: 16, image: 0 };
/** A cel chunk: its layer, place, opacity and kind, then the size and the pixels of its image. */
const celChunk = { layerAt: 0, xAt: 2, yAt: 4, opacityAt: 6, typeAt: 7, widthAt: 16, heightAt: 18 };
const celTypes = { raw: 0, compressed: 2 };
const pixelsAt = 20;
const rgbaDepth = 32;
const wordBytes = 2;

/** The layers of the file's first frame by name; a layer with nothing drawn on it is all clear. */
export async function readAseLayers(bytes: Uint8Array): Promise<Map<string, LayerImage>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(header.magicAt, true) !== header.magic) {
    throw new Error('not an .ase file');
  }
  if (view.getUint16(header.depthAt, true) !== rgbaDepth) {
    throw new Error('only sprites in RGB color mode are read: switch the sprite to RGB');
  }
  const width = view.getUint16(header.widthAt, true);
  const height = view.getUint16(header.heightAt, true);
  const frame = header.size;
  if (view.getUint16(frame + frameHeader.magicAt, true) !== frameHeader.magic) {
    throw new Error('the .ase file has no frame');
  }
  const chunks =
    view.getUint32(frame + frameHeader.chunksAt, true) ||
    view.getUint16(frame + frameHeader.oldChunksAt, true);

  /** Every layer in the file's order, images by name; a group has no image. */
  const layers: { image: LayerImage | null; opacity: number }[] = [];
  const images = new Map<string, LayerImage>();
  let at = frame + frameHeader.size;
  for (let index = 0; index < chunks; index++) {
    const size = view.getUint32(at, true);
    const type = view.getUint16(at + chunkHeader.typeAt, true);
    const body = at + chunkHeader.size;
    if (type === chunkTypes.layer) {
      const isImage = view.getUint16(body + layerChunk.typeAt, true) === layerChunk.image;
      const nameLength = view.getUint16(body + layerChunk.nameAt, true);
      const nameStart = body + layerChunk.nameAt + wordBytes;
      const name = new TextDecoder().decode(bytes.subarray(nameStart, nameStart + nameLength));
      let image: LayerImage | null = null;
      if (isImage) {
        image = { width, height, data: new Uint8ClampedArray(width * height * pixelBytes) };
        images.set(name, image);
      }
      layers.push({ image, opacity: view.getUint8(body + layerChunk.opacityAt) });
    } else if (type === chunkTypes.cel) {
      const layer = layers[view.getUint16(body + celChunk.layerAt, true)];
      const celType = view.getUint16(body + celChunk.typeAt, true);
      if (layer.image && (celType === celTypes.raw || celType === celTypes.compressed)) {
        const packed = bytes.subarray(body + pixelsAt, at + size);
        const pixels = celType === celTypes.raw ? packed : await inflate(packed);
        const opacity =
          (view.getUint8(body + celChunk.opacityAt) * layer.opacity) / opaque / opaque;
        placeCel(layer.image, pixels, {
          x: view.getInt16(body + celChunk.xAt, true),
          y: view.getInt16(body + celChunk.yAt, true),
          width: view.getUint16(body + celChunk.widthAt, true),
          height: view.getUint16(body + celChunk.heightAt, true),
          opacity,
        });
      }
    }
    at += size;
  }
  return images;
}

/** zlib data → the bytes it holds. */
async function inflate(packed: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([packed.slice()])
    .stream()
    .pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Copies a cel's pixels into its layer's image, what falls outside the sprite left out. */
function placeCel(
  image: LayerImage,
  pixels: Uint8Array,
  cel: { x: number; y: number; width: number; height: number; opacity: number },
): void {
  for (let row = 0; row < cel.height; row++) {
    const y = cel.y + row;
    if (y < 0 || y >= image.height) {
      continue;
    }
    for (let column = 0; column < cel.width; column++) {
      const x = cel.x + column;
      if (x < 0 || x >= image.width) {
        continue;
      }
      const from = (row * cel.width + column) * pixelBytes;
      const to = (y * image.width + x) * pixelBytes;
      image.data.set(pixels.subarray(from, from + alphaByte), to);
      image.data[to + alphaByte] = Math.round(pixels[from + alphaByte] * cel.opacity);
    }
  }
}
