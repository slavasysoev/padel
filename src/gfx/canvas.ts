import { screenHeight, screenWidth } from '../config/render.js';

/** Bytes per pixel in image data: red, green, blue, alpha. */
export const pixelBytes = 4;
/** The value of a fully opaque channel. */
export const opaque = 255;

/** Current drawing context. All primitives draw here. */
export let drawingContext: CanvasRenderingContext2D;

export function initCanvas(id: string): HTMLCanvasElement {
  const canvas = document.getElementById(id);
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error(`canvas #${id} not found`);
  }
  canvas.width = screenWidth;
  canvas.height = screenHeight;
  drawingContext = contextOf(canvas);

  const fit = (): void => {
    const fitRatio = Math.min(window.innerWidth / screenWidth, window.innerHeight / screenHeight);
    // Integer scale keeps pixels crisp; on small screens we just scale down.
    const scale = fitRatio >= 1 ? Math.floor(fitRatio) : fitRatio;
    canvas.style.width = `${screenWidth * scale}px`;
    canvas.style.height = `${screenHeight * scale}px`;
  };
  window.addEventListener('resize', fit);
  fit();
  return canvas;
}

export function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('2d context is not available');
  }
  context.imageSmoothingEnabled = false;
  return context;
}

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Makes all primitives draw into `context` while `draw` runs. */
export function drawInto(context: CanvasRenderingContext2D, draw: () => void): void {
  const previousContext = drawingContext;
  drawingContext = context;
  try {
    draw();
  } finally {
    drawingContext = previousContext;
  }
}

/**
 * Creates a canvas of screen size plus `marginX`/`marginY` on each side and draws into it via draw.
 * Screen coordinates stay the same: (0, 0) is `margin` pixels in from the canvas corner.
 */
export function renderOffscreen(draw: () => void, marginX = 0, marginY = 0): HTMLCanvasElement {
  const offscreen = createCanvas(screenWidth + 2 * marginX, screenHeight + 2 * marginY);
  const context = contextOf(offscreen);
  context.translate(marginX, marginY);
  drawInto(context, draw);
  return offscreen;
}
