import type { Theme } from '../themes/theme.js';
import { onFrameResize } from '../../gfx/frame.js';
import { cameraPan } from '../../config/camera.js';
import {
  renderOffscreen,
  drawingContext,
  renderFrameLayer,
  drawFrameLayer,
  sceneShade,
  alphaMask,
  alphaShift,
  contextOf,
  createCanvas,
  opaque,
  pixelsOf,
} from '../../gfx/canvas.js';
import { frontPanel, projectToScreen } from '../../gfx/projection.js';
import {
  centerX,
  courtWidth,
  netY,
  netHeight,
  courtLength,
  backWallHeight,
} from '../../config/court.js';
import { fillPolygon, drawLine, drawRectangle } from '../../gfx/primitives.js';
import { colors, effects, type ShadowCaster } from '../../config/render.js';
import { wallShadow } from '../../config/materials.js';
import { isNetMoving, netShiftAt, netSlopeAt, netSpacing } from './netSwing.js';
import { clamp, linearInterpolation } from '../../utils/math.js';
import { shadowOnFloor, shadowPaint } from './shadows.js';

const netPostHeight = 1.0;
/** Net post in pixels: outlined, 2 wide inside. */
const netPostOutlineWidth = 4;
const netTapeThickness = 2;
/** Rows of the tape and its shade on top of the net; the mesh is under them. */
const tapeRows = netTapeThickness + 1;
const nearWallBaseZ = 0.05;
const nearWallFrameThickness = 2;

/** The baked net: its pixels, where its top is in each pixel column, and where its bottom is. */
type BakedNet = {
  layer: HTMLCanvasElement;
  words: Uint32Array;
  /** Layer row of the topmost pixel of each layer column between the posts, else -1. */
  tops: Int16Array;
  /** Layer row of the topmost pixel of the net. */
  highest: number;
  /** Layer row below the net's last. */
  bottomEdge: number;
};

/** The net and each theme's foreground, baked in each shade of the light, by its steps. */
const netLayers: BakedNet[] = [];
const foregroundLayers = new Map<Theme, HTMLCanvasElement[]>();
onFrameResize(() => {
  foregroundLayers.clear();
});

/** The net's top `x` m along it at rest, m above the floor: the center strap holds it lower. */
function topHeightAt(x: number): number {
  const fromCenter = (x - centerX) / centerX;
  return netHeight + effects.net.sag * (fromCenter ** 2 - 1 / 2);
}

/** How many pixel columns on each side of a step in the net's top are dithered. */
const stepDither = 3;

/**
 * The screen row of the net's top in each pixel column of the net. The sag
 * is far shallower than a pixel per pixel, so its steps are long and sharp; where the top goes
 * a row up or down, the columns around the step take either row by turns, as a dither would.
 */
function topRows(extent: NetExtent): number[] {
  const { left, right } = extent;
  const count = right - left;
  const rows = Array.from({ length: count }, (_, index) => {
    const x = netXAt(extent, left + index);
    return Math.round(projectToScreen(x, netY, topHeightAt(x))[1]);
  });
  const dithered = rows.slice();
  for (let index = 1; index < count; index++) {
    if (rows[index] === rows[index - 1]) {
      continue;
    }
    for (
      let near = Math.max(0, index - stepDither);
      near < Math.min(count, index + stepDither);
      near++
    ) {
      dithered[near] = (left + near) % 2 === 0 ? rows[index - 1] : rows[index];
    }
  }
  return dithered;
}

/** The net is drawn between the halves when sorting by depth; it gives where it was struck. */
export function drawNet(): void {
  const { marginX, marginY } = cameraPan;
  const baked = (netLayers[sceneShade] ??= bakeNet());
  if (isNetMoving()) {
    drawGivingNet(baked);
  } else {
    drawingContext.drawImage(baked.layer, -marginX, -marginY);
  }
}

function bakeNet(): BakedNet {
  const { marginX, marginY } = cameraPan;
  const extent = netExtent();
  const { left, right, bottomEdge } = extent;
  const layer = renderOffscreen(
    () => {
      const tops = topRows(extent);
      tops.forEach((top, index) => {
        const column = left + index;
        // The net ends at the last row of the floor line, which `bottomEdge` is the one past.
        drawRectangle(column, top, 1, bottomEdge - 1 - top, colors.netFill);
        for (let row = top; row < bottomEdge - 1; row++) {
          if ((column + row) % 2 === 0) {
            drawRectangle(column, row, 1, 1, colors.netMesh);
          }
        }
        drawRectangle(column, top, 1, netTapeThickness, colors.netTape);
        drawRectangle(column, top + netTapeThickness, 1, 1, colors.netTapeShade);
      });
      for (const x of [0, courtWidth]) {
        const [bottomX, bottomY] = projectToScreen(x, netY, 0);
        const top = projectToScreen(x, netY, netPostHeight)[1];
        drawRectangle(bottomX - 2, top - 1, netPostOutlineWidth, bottomY - top + 2, colors.outline);
        drawRectangle(bottomX - 1, top, 2, bottomY - top, colors.netPost);
      }
    },
    marginX,
    marginY,
  );
  const pixels = pixelsOf(layer);
  const words = new Uint32Array(pixels.data.buffer);
  const tops = new Int16Array(layer.width).fill(-1);
  let highest = layer.height;
  for (let column = left; column < right; column++) {
    for (let row = 0; row < bottomEdge + marginY; row++) {
      if (words[row * layer.width + column + marginX] >>> alphaShift !== 0) {
        tops[column + marginX] = row;
        highest = Math.min(highest, row);
        break;
      }
    }
  }
  return { layer, words, tops, highest, bottomEdge: bottomEdge + marginY };
}

/**
 * Where the net is on the screen: its pixel columns between the posts, the screen row below its
 * last, the screen column of its left end and how many meters a pixel column is along it.
 */
type NetExtent = {
  left: number;
  right: number;
  bottomEdge: number;
  originX: number;
  metersPerPixel: number;
};

function netExtent(): NetExtent {
  const [, , bottomRight, bottomLeft] = frontPanel(0, courtWidth, netY, 0, netHeight);
  return {
    // The posts stand at the ends of the net, half of each over it.
    left: Math.round(bottomLeft[0]) + netPostOutlineWidth / 2,
    right: Math.round(bottomRight[0]) - netPostOutlineWidth / 2,
    bottomEdge: Math.round(bottomLeft[1]) + 1,
    originX: bottomLeft[0],
    metersPerPixel: courtWidth / (bottomRight[0] - bottomLeft[0]),
  };
}

/** How far along the net, m, the middle of the pixel column is. */
function netXAt(extent: NetExtent, pixelColumn: number): number {
  return (pixelColumn + 1 / 2 - extent.originX) * extent.metersPerPixel;
}

/** The picture of the cloth, redrawn while it swings: its pixels, and the canvas they go to. */
type ClothPicture = { context: CanvasRenderingContext2D; pixels: ImageData; words: Uint32Array };
let cloth: ClothPicture | null = null;

function clothPicture(width: number, height: number): ClothPicture {
  if (cloth?.pixels.width !== width || cloth.pixels.height !== height) {
    const pixels = new ImageData(width, height);
    cloth = {
      context: contextOf(createCanvas(width, height)),
      pixels,
      words: new Uint32Array(pixels.data.buffer),
    };
  }
  cloth.words.fill(0);
  return cloth;
}

/**
 * The baked net with its pixels moved by the cloth, the posts left alone: each pixel column is
 * cut at the cloth's rows, and each piece stretched to where its ends have been pushed. The mesh
 * is taken from the column toward the dent, and its fill is denser the nearer it is pushed to
 * the camera.
 */
function drawGivingNet(baked: BakedNet): void {
  const { marginX, marginY } = cameraPan;
  const { layer } = baked;
  const extent = netExtent();
  const { left, right } = extent;
  // Left of the net with its post, and right of it with the other.
  const leftWidth = left + marginX;
  drawingContext.drawImage(
    layer,
    0,
    0,
    leftWidth,
    layer.height,
    -marginX,
    -marginY,
    leftWidth,
    layer.height,
  );
  const rightWidth = layer.width - right - marginX;
  drawingContext.drawImage(
    layer,
    right + marginX,
    0,
    rightWidth,
    layer.height,
    right,
    -marginY,
    rightWidth,
    layer.height,
  );
  const width = right - left;
  const regionTop = Math.max(0, baked.highest - clothReach);
  const picture = clothPicture(width, baked.bottomEdge - regionTop);
  for (let pixelColumn = left; pixelColumn < right; pixelColumn++) {
    drawClothColumn(picture, baked, extent, regionTop, pixelColumn);
  }
  picture.context.putImageData(picture.pixels, 0, 0);
  drawingContext.drawImage(picture.context.canvas, left, regionTop - marginY);
}

/** Pixels above the net's top that the cloth can reach. */
const clothReach = Math.ceil(effects.net.maxPixels) + 1;
const clothShifts = new Float64Array(effects.net.rows);
const clothSlopes = new Float64Array(effects.net.rows);

/** The screen row of a cloth row on a pixel column of the net whose top is `top`, at rest. */
function restPixelRow(clothRow: number, top: number, bottomEdge: number): number {
  return bottomEdge - (clothRow / (effects.net.rows - 1)) * (bottomEdge - top);
}

/** One pixel column of the net, its pieces put where the cloth has them. */
function drawClothColumn(
  picture: ClothPicture,
  baked: BakedNet,
  extent: NetExtent,
  regionTop: number,
  pixelColumn: number,
): void {
  const { marginX } = cameraPan;
  const { left, right } = extent;
  const { rows: clothRows, columns: clothColumns } = effects.net;
  const { crumple, shading, minShading, maxShading } = effects.net;
  const { words, tops, bottomEdge, layer } = baked;
  const topEdge = tops[pixelColumn + marginX];
  if (topEdge < 0) {
    return;
  }
  const position = clamp(netXAt(extent, pixelColumn) / netSpacing, 0, clothColumns - 1);
  const clothColumn = Math.min(Math.floor(position), clothColumns - 2);
  const fraction = position - clothColumn;
  for (let clothRow = 0; clothRow < clothRows; clothRow++) {
    clothShifts[clothRow] = linearInterpolation(
      netShiftAt(clothColumn, clothRow),
      netShiftAt(clothColumn + 1, clothRow),
      fraction,
    );
    clothSlopes[clothRow] = linearInterpolation(
      netSlopeAt(clothColumn, clothRow),
      netSlopeAt(clothColumn + 1, clothRow),
      fraction,
    );
  }
  for (let clothRow = 0; clothRow < clothRows - 1; clothRow++) {
    const crumpled = Math.round(
      (crumple * (clothSlopes[clothRow] + clothSlopes[clothRow + 1])) / 2,
    );
    const sourceColumn = clamp(pixelColumn - crumpled, left, right - 1) + marginX;
    // The column it is taken from may have its top a pixel higher or lower.
    const sourceTop = tops[sourceColumn];
    const lowerSource = restPixelRow(clothRow, sourceTop, bottomEdge);
    const upperSource = restPixelRow(clothRow + 1, sourceTop, bottomEdge);
    const lowerTarget = restPixelRow(clothRow, topEdge, bottomEdge) + clothShifts[clothRow];
    const upperTarget = restPixelRow(clothRow + 1, topEdge, bottomEdge) + clothShifts[clothRow + 1];
    const from = Math.max(regionTop, Math.round(upperTarget));
    const to = Math.min(bottomEdge, Math.round(lowerTarget));
    const shift = (clothShifts[clothRow] + clothShifts[clothRow + 1]) / 2;
    const density = clamp(1 + shading * shift, minShading, maxShading);
    for (let target = from; target < to; target++) {
      const share = (target + 1 / 2 - upperTarget) / (lowerTarget - upperTarget);
      let sourceRow = clamp(
        Math.floor(upperSource + share * (lowerSource - upperSource)),
        sourceTop,
        bottomEdge - 1,
      );
      // The mesh is a checkerboard: a pixel taken from the wrong shade of it is swapped for the
      // one beside it, so that the mesh does not clot into dark lines.
      const isMesh = sourceRow >= sourceTop + tapeRows;
      if (isMesh && (sourceColumn + sourceRow + pixelColumn + marginX + target) % 2 !== 0) {
        sourceRow += sourceRow + 1 < bottomEdge - 1 ? 1 : -1;
      }
      picture.words[(target - regionTop) * picture.pixels.width + pixelColumn - left] = denserFill(
        words[sourceRow * layer.width + sourceColumn],
        density,
      );
    }
  }
}

/** The pixel word with its alpha `density` times as much, if it is see-through: the net's fill. */
function denserFill(word: number, density: number): number {
  const alpha = word >>> alphaShift;
  if (alpha === 0 || alpha === opaque) {
    return word;
  }
  const denser = Math.min(opaque, Math.round(alpha * density));
  return ((denser << alphaShift) | (word & ~alphaMask)) >>> 0;
}

/** Near glass (frame only) and the theme's foreground, in front of everything. */
export function drawForeground(theme: Theme): void {
  const { marginX, marginY } = cameraPan;
  let layers = foregroundLayers.get(theme);
  if (!layers) {
    layers = [];
    foregroundLayers.set(theme, layers);
  }
  const foregroundLayer = (layers[sceneShade] ??= renderFrameLayer(
    () => {
      for (const x of [0, courtWidth]) {
        drawLine(
          projectToScreen(x, courtLength, 0),
          projectToScreen(x, courtLength, backWallHeight),
          colors.nearWallFrame,
          nearWallFrameThickness,
        );
      }
      drawLine(
        projectToScreen(0, courtLength, nearWallBaseZ),
        projectToScreen(courtWidth, courtLength, nearWallBaseZ),
        colors.nearWallBase,
        nearWallFrameThickness,
      );
      theme.drawForeground();
    },
    marginX,
    marginY,
  ));
  drawFrameLayer(foregroundLayer, marginX, marginY);
}

/** The net's shadow: its mesh dotted on the floor, the tape a solid line. */
export function drawNetShadow(caster: ShadowCaster): void {
  const [topLeft, topRight, bottomRight, bottomLeft] = frontPanel(
    0,
    courtWidth,
    netY,
    0,
    netHeight,
  );
  const tapeLeft = shadowOnFloor(bottomLeft, bottomLeft[1] - topLeft[1], caster);
  const tapeRight = shadowOnFloor(bottomRight, bottomRight[1] - topRight[1], caster);
  fillPolygon([bottomLeft, bottomRight, tapeRight, tapeLeft], shadowPaint(caster, wallShadow.mesh));
  drawLine(tapeLeft, tapeRight, shadowPaint(caster));
}
