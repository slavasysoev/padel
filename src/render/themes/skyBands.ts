// A sky of color bands from the top of the screen, dithered into each other.
import { screenHeight, screenWidth } from '../../config/render.js';
import { drawRectangle } from '../../gfx/primitives.js';

/** Height of a sky color band, pixels. */
const skyBandHeight = 12;
const ditherFine = 2;
const ditherCoarse = 4;
const ditherCoarseShift = 3;

/** The bands from the top; the last one fills down to the bottom of the screen. */
export function drawSkyBands(bands: readonly string[]): void {
  bands.forEach((color, band) => {
    const top = band * skyBandHeight;
    const isLast = band === bands.length - 1;
    drawRectangle(0, top, screenWidth, isLast ? screenHeight - top : skyBandHeight, color);
    if (band === 0) {
      return;
    }
    for (let x = 0; x < screenWidth; x++) {
      if ((x + band) % ditherFine === 0) {
        drawRectangle(x, top - 1, 1, 1, color);
      }
      if ((x + band * ditherCoarseShift) % ditherCoarse === 0) {
        drawRectangle(x, top - 2, 1, 1, color);
      }
    }
  });
}
