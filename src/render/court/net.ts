import type { Theme } from '../themes/theme.js';
import { onFrameResize } from '../../gfx/frame.js';
import { cameraPan } from '../../config/camera.js';
import {
  renderOffscreen,
  drawingContext,
  renderFrameLayer,
  drawFrameLayer,
  createCanvas,
  contextOf,
} from '../../gfx/canvas.js';
import { frontPanel, projectToScreen } from '../../gfx/projection.js';
import { courtWidth, netY, netHeight, courtLength, backWallHeight } from '../../config/court.js';
import { fillPolygon, drawLine, drawRectangle } from '../../gfx/primitives.js';
import { colors, type ShadowCaster } from '../../config/render.js';
import { isNetMoving, netDropAt, netCrumpleAt } from './sway.js';
import { clamp } from '../../utils/math.js';
import { shadowOnFloor } from './shadows.js';

const netPostHeight = 1.0;
/** Net post in pixels: outlined, 2 wide inside. */
const netPostOutlineWidth = 4;
const netTapeThickness = 2;
const nearWallBaseZ = 0.05;
const nearWallFrameThickness = 2;

let netLayer: HTMLCanvasElement | null = null;
const foregroundLayers = new Map<Theme, HTMLCanvasElement>();
onFrameResize(() => {
  foregroundLayers.clear();
});

/** The net is drawn between the halves when sorting by depth; it gives where it was struck. */
export function drawNet(): void {
  const { marginX, marginY } = cameraPan;
  netLayer ??= renderOffscreen(
    () => {
      const quad = frontPanel(0, courtWidth, netY, 0, netHeight);
      const [topLeft, topRight] = quad;
      fillPolygon(quad, colors.netFill);
      fillPolygon(quad, colors.netMesh, (x, y) => (x + y) % 2 === 0);
      drawLine(topLeft, topRight, colors.netTape, netTapeThickness);
      drawLine(
        [topLeft[0], topLeft[1] + netTapeThickness],
        [topRight[0], topRight[1] + netTapeThickness],
        colors.netTapeShade,
      );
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
  if (isNetMoving()) {
    drawGivingNet(netLayer);
  } else {
    drawingContext.drawImage(netLayer, -marginX, -marginY);
  }
}

/**
 * The baked net with each pixel column between the posts squashed down to its swinging top and
 * taken from the mesh drawn toward the dent; the bottom and the posts stay put.
 */
function drawGivingNet(layer: HTMLCanvasElement): void {
  const { marginX, marginY } = cameraPan;
  const [topLeft, , bottomRight, bottomLeft] = frontPanel(0, courtWidth, netY, 0, netHeight);
  // The posts stand at the ends of the net, half of each over it.
  const left = Math.round(bottomLeft[0]) + netPostOutlineWidth / 2;
  const right = Math.round(bottomRight[0]) - netPostOutlineWidth / 2;
  const top = Math.round(topLeft[1]);
  const height = Math.round(bottomLeft[1]) - top + 1;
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
  const metersPerPixel = courtWidth / (bottomRight[0] - bottomLeft[0]);
  for (let column = left; column < right; column++) {
    const x = (column + 1 / 2 - bottomLeft[0]) * metersPerPixel;
    const drop = Math.round(netDropAt(x));
    const source = clamp(column - Math.round(netCrumpleAt(x)), left, right - 1);
    drawingContext.drawImage(
      layer,
      source + marginX,
      top + marginY,
      1,
      height,
      column,
      top + drop,
      1,
      height - drop,
    );
  }
}

/** Near glass (frame only) and the theme's foreground, in front of everything. */
export function drawForeground(theme: Theme): void {
  const { marginX, marginY } = cameraPan;
  let foregroundLayer = foregroundLayers.get(theme);
  if (!foregroundLayer) {
    foregroundLayer = renderFrameLayer(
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
    );
    foregroundLayers.set(theme, foregroundLayer);
  }
  drawFrameLayer(foregroundLayer, marginX, marginY);
}

/** Side of the checker tile that dots the net's shadow like its mesh. */
const meshTileSize = 2;
let netShadowPattern: CanvasPattern | null = null;

/** Every other pixel in the shadow color: one fill instead of a pixel at a time. */
function netShadowFill(): CanvasPattern {
  if (!netShadowPattern) {
    const tile = createCanvas(meshTileSize, meshTileSize);
    const context = contextOf(tile);
    context.fillStyle = colors.shadowSolid;
    context.fillRect(0, 0, 1, 1);
    context.fillRect(1, 1, 1, 1);
    netShadowPattern = drawingContext.createPattern(tile, 'repeat');
    if (!netShadowPattern) {
      throw new Error('canvas pattern is not available');
    }
  }
  return netShadowPattern;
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
  drawingContext.globalAlpha = caster.alpha;
  fillPolygon([bottomLeft, bottomRight, tapeRight, tapeLeft], netShadowFill());
  drawLine(tapeLeft, tapeRight, colors.shadowSolid);
  drawingContext.globalAlpha = 1;
}
