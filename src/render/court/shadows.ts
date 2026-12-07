import { type Figure, drawFigureImage, silhouetteOf } from '../players/figure.js';
import type { ShadowCaster } from '../../config/render.js';
import { drawingContext } from '../../gfx/canvas.js';
import type { Point } from '../../utils/geometry.js';

/**
 * The body's shadow on the floor: the silhouette laid down from the feet, each pixel of height
 * moving it right and down by the sun's offsets. A hop lifts the shadow away from the feet too.
 */
export function drawPlayerShadow(figure: Figure, caster: ShadowCaster): void {
  drawingContext.save();
  drawingContext.translate(figure.footX, figure.footY);
  // Up the sprite (negative y) turns into right and down along the floor.
  drawingContext.transform(1, 0, -caster.right, -caster.down, 0, 0);
  drawingContext.globalAlpha = caster.alpha;
  drawFigureImage(figure, silhouetteOf(figure.sprite));
  drawingContext.restore();
}

/** Where on the floor the shadow of a point `height` pixels above `floorPoint` falls. */
export function shadowOnFloor(floorPoint: Point, height: number, caster: ShadowCaster): Point {
  return [floorPoint[0] + height * caster.right, floorPoint[1] + height * caster.down];
}
