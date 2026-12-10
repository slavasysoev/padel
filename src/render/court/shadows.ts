import { type Figure, drawFigureImage, silhouetteOf } from '../players/figure.js';
import { colors, type ShadowCaster } from '../../config/render.js';
import { contextOf, createCanvas, drawingContext } from '../../gfx/canvas.js';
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

/** Side of the checker tile that dots a shadow like a mesh. */
const meshTileSize = 2;
let meshPattern: CanvasPattern | null = null;

/** Every other pixel in the shadow color: one fill instead of a pixel at a time. */
export function meshShadowFill(): CanvasPattern {
  if (!meshPattern) {
    const tile = createCanvas(meshTileSize, meshTileSize);
    const context = contextOf(tile);
    context.fillStyle = colors.shadowSolid;
    context.fillRect(0, 0, 1, 1);
    context.fillRect(1, 1, 1, 1);
    meshPattern = drawingContext.createPattern(tile, 'repeat');
    if (!meshPattern) {
      throw new Error('canvas pattern is not available');
    }
  }
  return meshPattern;
}
