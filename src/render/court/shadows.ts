// The shadows on the floor: drawn into a mask, through which the floor a shade darker is put onto
// the frame, so a shadow darkens what lies under it along its ramps.
import { type Figure, drawFigureImage, silhouetteOf } from '../players/figure.js';
import { cameraPan } from '../../config/camera.js';
import type { TranslucentColor } from '../../config/palette.js';
import { colors, floorShade, type ShadowCaster } from '../../config/render.js';
import {
  contextOf,
  createCanvas,
  drawFrameLayer,
  drawingContext,
  drawInto,
  keepFrameSize,
} from '../../gfx/canvas.js';
import type { Point } from '../../utils/geometry.js';

/** The mask of the shadows, as large as the frame. */
const shadeContext = keepFrameSize(contextOf(createCanvas(1, 1)));

/**
 * The shadows `drawShadows` draws, showing `shaded` — the floor in their shade, a layer of the
 * frame's size plus the camera pan margin — where they fall.
 */
export function drawFloorShade(shaded: HTMLCanvasElement, drawShadows: () => void): void {
  const { canvas } = shadeContext;
  shadeContext.setTransform(1, 0, 0, 1, 0, 0);
  shadeContext.clearRect(0, 0, canvas.width, canvas.height);
  shadeContext.setTransform(drawingContext.getTransform());
  drawInto(shadeContext, () => {
    drawShadows();
    shadeContext.globalCompositeOperation = 'source-in';
    drawFrameLayer(shaded, cameraPan.marginX, cameraPan.marginY);
    shadeContext.globalCompositeOperation = 'source-over';
  });
  drawingContext.save();
  drawingContext.setTransform(1, 0, 0, 1, 0, 0);
  drawingContext.drawImage(canvas, 0, 0);
  drawingContext.restore();
}

/** The paint of the caster's shadow in the mask: `share` of the pixels of a full one. */
export function shadowPaint(caster: ShadowCaster, share = 1): TranslucentColor {
  return {
    color: colors.shadowSolid,
    alpha: Math.min(1, caster.alpha / floorShade.fullAlpha) * share,
  };
}

/**
 * The body's shadow on the floor: the silhouette laid down from the feet, each pixel of height
 * moving it right and down by the sun's offsets. A hop lifts the shadow away from the feet too.
 */
export function drawPlayerShadow(figure: Figure, caster: ShadowCaster): void {
  drawingContext.save();
  drawingContext.translate(figure.footX, figure.footY);
  // Up the sprite (negative y) turns into right and down along the floor.
  drawingContext.transform(1, 0, -caster.right, -caster.down, 0, 0);
  drawFigureImage(figure, silhouetteOf(figure.sprite, shadowPaint(caster)));
  drawingContext.restore();
}

/** Where on the floor the shadow of a point `height` pixels above `floorPoint` falls. */
export function shadowOnFloor(floorPoint: Point, height: number, caster: ShadowCaster): Point {
  return [floorPoint[0] + height * caster.right, floorPoint[1] + height * caster.down];
}
