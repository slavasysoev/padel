// A theme is the venue of the match: what surrounds the court, the sky above it and its light.
// The still court (its floor, lines and wall frames) is in the venue's picture; its glass, its net
// and the stands are drawn the same everywhere but for their colors.
import { cameraPan } from '../../config/camera.js';
import { maxFrame, screenHeight, screenWidth, type LightCycle } from '../../config/render.js';
import { drawingContext } from '../../gfx/canvas.js';
import { imageInLight } from '../../gfx/shade.js';
import type { Point } from '../../utils/geometry.js';
import type { StandPalette } from '../crowd/stands.js';

/**
 * Where a venue's pictures lie, screen pixels: the largest frame with the camera's pan margin
 * around it. A picture of a bottom corner is moved with the frame's corner (see `cornerShift`).
 */
export const pictureArea = {
  left: -(maxFrame.width - screenWidth) / 2 - cameraPan.marginX,
  top: -(maxFrame.height - screenHeight) / 2 - cameraPan.marginY,
  width: maxFrame.width + 2 * cameraPan.marginX,
  height: maxFrame.height + 2 * cameraPan.marginY,
};

/** Draws a venue's picture in its place in the scene's light, moved by `shift` pixels. */
export function drawPicture(image: HTMLCanvasElement, [shiftX, shiftY]: Point = [0, 0]): void {
  drawingContext.drawImage(
    imageInLight(image),
    pictureArea.left + shiftX,
    pictureArea.top + shiftY,
  );
}

/** The metal of the court's walls: the posts, rails and mesh, and the lit edge of the top rail. */
export type WallPalette = { frame: string; light: string };

export type Theme = {
  /** The light over the venue's cycle: the club turns from day to night, the station keeps it. */
  lightCycle: LightCycle;
  stands: StandPalette;
  walls: WallPalette;
  /** Baked once behind the stands: the landscape, the ground and the court on it. */
  drawBackdrop: () => void;
  /** Baked once over the court's walls: tall things standing beside the court. */
  drawBesideCourt: () => void;
  /** Baked once in front of everything, in the bottom corners. */
  drawForeground: () => void;
  /** What moves at the venue `elapsed` s into the match, drawn live over the baked world. */
  drawMotion?: (elapsed: number) => void;
  /** What the light does not dim — lamps, sparks, motes — `elapsed` s into the match. */
  drawAboveLight?: (elapsed: number) => void;
  /** The sky behind the world `elapsed` s into the match; panX is the camera's pan, pixels. */
  skyImage: (elapsed: number, panX: number) => HTMLCanvasElement;
};
