// The trees of the club's grounds: those on the lawn are drawn live, bending in the wind, those
// behind the hedge are baked with the landscape. Each comes from its place, whatever the window.
import { clubPaths, clubTrees, treeKinds, type TreeKind } from '../../config/club.js';
import { colors } from '../../config/render.js';
import { contextOf, createCanvas, drawingContext, drawInto } from '../../gfx/canvas.js';
import { onFrameResize } from '../../gfx/frame.js';
import { drawRectangle, fillEllipse, fillPolygon, type Blob } from '../../gfx/primitives.js';
import { projectToScreen } from '../../gfx/projection.js';
import { linearInterpolation } from '../../utils/math.js';
import { hashPick, integerHashRandom } from '../../utils/random.js';
import { backdropEdges, nearFloorEdge } from '../court/background.js';
import { drawLeaves } from './leaves.js';

/** Independent draws for the same tree or leaf. */
const salts = { grows: 0, x: 1, y: 2, height: 3, kind: 4, palette: 5, leafX: 6, leafY: 7 };
/** Hashes of neighboring rows of the grid, and of the leaves of neighboring trees, are this far apart. */
const rowStride = 1000;
const leafStride = 512;
const placedHash = 70001;
const hedgeHash = 90001;

/** Half the sprite's width, a share of the tree's height; the trunk's width and the pixels around. */
const halfWidthShare = 0.46;
const trunkShare = 0.055;
const trunkTop = 0.6;
const spritePadding = 4;
/** One leaf cluster for this many pixels of the sprite. */
const pixelsPerLeaf = 34;
/** The tree bends in slices this high, pixels. */
const sliceHeight = 6;
/** A shadow's half-axes, shares of the tree's height. */
const shadowRadius = { x: 0.24, y: 0.07 };

type LawnTree = { x: number; y: number; height: number; kind: TreeKind; hash: number };
type TreeSprite = { canvas: HTMLCanvasElement; left: number; top: number; windPhase: number };

/** From the farthest to the nearest; built on first request. */
let sprites: TreeSprite[] | null = null;
onFrameResize(() => {
  sprites = null;
});

/** The trees that the frame may show, the far ones first. */
function lawnTrees(): LawnTree[] {
  const { grid, minHeight, maxHeight } = clubTrees;
  const trees: LawnTree[] = clubTrees.placed.map(({ x, y, height, kind }, index) => ({
    x,
    y,
    height,
    kind: treeKinds[kind],
    hash: placedHash + index,
  }));
  const { left, right } = backdropEdges();
  const [farMeter] = projectToScreen(0, grid.far, 0);
  const metersPerPixel = 1 / (projectToScreen(1, grid.far, 0)[0] - farMeter);
  const firstColumn = Math.floor(((left - farMeter) * metersPerPixel) / grid.stepX) - 1;
  const lastColumn = Math.ceil(((right - farMeter) * metersPerPixel) / grid.stepX);
  const lastRow = Math.ceil((nearFloorEdge(0) + maxHeight - grid.far) / grid.stepY);
  for (let row = 0; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const hash = row * rowStride + column;
      const x = (column + integerHashRandom(hash, salts.x) * grid.jitter) * grid.stepX;
      const y = grid.far + (row + integerHashRandom(hash, salts.y) * grid.jitter) * grid.stepY;
      const rightEdge = y < grid.houseNear ? grid.rightHouse : grid.right;
      const isPath = x > 0 && isOnCrossPath(y);
      const isFree = (x < grid.left || x > rightEdge) && !isPath;
      if (isFree && integerHashRandom(hash, salts.grows) < grid.chance) {
        const height = linearInterpolation(
          minHeight,
          maxHeight,
          integerHashRandom(hash, salts.height),
        );
        trees.push({ x, y, height, kind: hashPick(treeKinds, hash, salts.kind), hash });
      }
    }
  }
  return trees.sort((first, second) => first.y - second.y);
}

/** The path that runs right from the clubhouse stays clear of trunks. */
function isOnCrossPath(y: number): boolean {
  const { fromY, toY = fromY } = clubPaths[clubPaths.length - 1];
  return y > fromY - 1 && y < toY + 1;
}

/** A tree `height` pixels tall; its foot is in the middle of the bottom edge, `spritePadding` above it. */
function drawTreeSprite(
  kind: TreeKind,
  height: number,
  palette: readonly string[],
  hash: number,
): HTMLCanvasElement {
  const middle = Math.round(height * halfWidthShare) + spritePadding;
  const foot = Math.round(height) + spritePadding;
  const canvas = createCanvas(2 * middle, foot + spritePadding);
  drawInto(contextOf(canvas), () => {
    const trunkWidth = Math.max(2, Math.round(height * trunkShare));
    const trunkLeft = middle - Math.floor(trunkWidth / 2);
    const trunkHeight = Math.round(height * trunkTop);
    drawRectangle(trunkLeft, foot - trunkHeight, trunkWidth, trunkHeight, colors.bark[1]);
    drawRectangle(trunkLeft + trunkWidth - 1, foot - trunkHeight, 1, trunkHeight, colors.bark[0]);
    // The leaves are scattered over the crown only.
    const crown = createCanvas(canvas.width, canvas.height);
    drawInto(contextOf(crown), () => {
      if ('blobs' in kind) {
        const blobs = kind.blobs.map((blob): Blob => ({
          x: Math.round(middle + blob.x * height),
          y: Math.round(foot - blob.y * height),
          radius: Math.max(2, Math.round(blob.radius * height)),
        }));
        drawLeaves(blobs, palette[2]);
      } else {
        for (const { bottom, top, halfWidth } of kind.tiers) {
          const base = foot - bottom * height;
          const tip = foot - top * height;
          const half = halfWidth * height;
          fillPolygon(
            [
              [middle - half, base],
              [middle, tip],
              [middle + half, base],
            ],
            palette[1],
          );
          fillPolygon(
            [
              [middle - half, base],
              [middle, tip],
              [middle - half / 2, base],
            ],
            palette[2],
          );
          drawRectangle(middle - half, base - 1, Math.round(2 * half), 1, palette[0]);
        }
      }
      drawingContext.globalCompositeOperation = 'source-atop';
      const leaves = Math.round((canvas.width * canvas.height) / pixelsPerLeaf);
      for (let leaf = 0; leaf < leaves; leaf++) {
        const leafHash = hash * leafStride + leaf;
        const leafX = integerHashRandom(leafHash, salts.leafX) * canvas.width;
        const leafY = integerHashRandom(leafHash, salts.leafY) * canvas.height;
        drawRectangle(leafX, leafY, 2, 1, palette[1 + (leaf % 2)]);
      }
    });
    drawingContext.drawImage(crown, 0, 0);
  });
  return canvas;
}

function buildSprites(): TreeSprite[] {
  return lawnTrees().flatMap(({ x, y, height, kind, hash }) => {
    const [footX, footY] = projectToScreen(x, y, 0);
    const pixelHeight = footY - projectToScreen(x, y, height)[1];
    const halfWidth = pixelHeight * halfWidthShare;
    const { left, right, bottom } = backdropEdges();
    if (footX + halfWidth < left || footX - halfWidth > right || footY - pixelHeight > bottom) {
      return [];
    }
    const palette = hashPick(clubTrees.palettes, hash, salts.palette);
    const canvas = drawTreeSprite(kind, pixelHeight, palette, hash);
    return {
      canvas,
      left: Math.round(footX - canvas.width / 2),
      top: Math.round(footY) + spritePadding - canvas.height,
      windPhase: x * clubTrees.wind.perMeter,
    };
  });
}

/** Baked into the lawn under the trees. */
export function drawTreeShadows(): void {
  for (const { x, y, height } of lawnTrees()) {
    const [footX, footY] = projectToScreen(x, y, 0);
    const pixelHeight = footY - projectToScreen(x, y, height)[1];
    const radiusX = Math.round(pixelHeight * shadowRadius.x);
    const radiusY = Math.round(pixelHeight * shadowRadius.y);
    fillEllipse(footX + radiusX / 2, footY, radiusX, radiusY, colors.shadow);
  }
}

/** The trees on the lawn `elapsed` s into the match: the higher, the more they bend. */
export function drawLawnTrees(elapsed: number): void {
  sprites ??= buildSprites();
  const { wind } = clubTrees;
  const gust = (1 + Math.sin(elapsed * wind.gustSpeed)) / 2;
  for (const { canvas, left, top, windPhase } of sprites) {
    const bend = wind.bend * gust * Math.sin(elapsed * wind.speed - windPhase);
    for (let sliceTop = 0; sliceTop < canvas.height;) {
      const shift = shiftAt(sliceTop);
      // Slices bent the same are drawn as one.
      let sliceBottom = sliceTop + sliceHeight;
      while (sliceBottom < canvas.height && shiftAt(sliceBottom) === shift) {
        sliceBottom += sliceHeight;
      }
      const height = Math.min(sliceBottom, canvas.height) - sliceTop;
      const { width } = canvas;
      drawingContext.drawImage(
        canvas,
        0,
        sliceTop,
        width,
        height,
        left + shift,
        top + sliceTop,
        width,
        height,
      );
      sliceTop = sliceBottom;
    }

    function shiftAt(row: number): number {
      return Math.round(bend * (1 - row / canvas.height));
    }
  }
}

/** Trees of different heights behind the hedge, on both sides of the court. */
export function drawTreesBehindHedge(): void {
  const { step, jitter, clearFrom, clearTo, footY, minHeight, maxHeight } = clubTrees.behindHedge;
  const { left, right } = backdropEdges();
  for (let index = Math.floor(left / step) - 2; index * step < right + maxHeight; index++) {
    const hash = hedgeHash + index;
    const x = Math.round(index * step + integerHashRandom(hash, salts.x) * jitter);
    if (x > clearFrom && x < clearTo) {
      continue;
    }
    const height = linearInterpolation(minHeight, maxHeight, integerHashRandom(hash, salts.height));
    const kind = hashPick(treeKinds, hash, salts.kind);
    const canvas = drawTreeSprite(kind, height, colors.farTrees, hash);
    drawingContext.drawImage(canvas, x - canvas.width / 2, footY - canvas.height);
  }
}
