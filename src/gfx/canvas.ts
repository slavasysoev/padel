import { screenHeight, screenWidth } from '../config/render.js';
import { fitFrame, frame, onFrameResize } from './frame.js';

/** Bytes per pixel in image data: red, green, blue, alpha. */
export const pixelBytes = 4;
/** Where a pixel's alpha byte is among its bytes. */
export const alphaByte = 3;
/** The value of a fully opaque channel. */
export const opaque = 255;

/** Current drawing context. All primitives draw here. */
export let drawingContext: CanvasRenderingContext2D;

/** `signal` removes the resize listener: a hot update sets the canvas up anew. */
export function initCanvas(id: string, signal: AbortSignal): HTMLCanvasElement {
  const canvas = document.getElementById(id);
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error(`canvas #${id} not found`);
  }
  drawingContext = keepFrameSize(contextOf(canvas));

  const fit = (): void => {
    const scale = fitFrame(window.innerWidth, window.innerHeight);
    canvas.style.width = `${frame.width * scale}px`;
    canvas.style.height = `${frame.height * scale}px`;
  };
  window.addEventListener('resize', fit, { signal });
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

/**
 * A layer of screen size plus the margins, drawn anew only when `key` changes: call the result every
 * frame to put the layer in its place.
 */
export function createKeyedLayer(
  marginX: number,
  marginY: number,
): (key: string, draw: () => void) => void {
  let context: CanvasRenderingContext2D | null = null;
  let drawnKey = '';
  return (key, draw) => {
    if (!context) {
      context = contextOf(createCanvas(screenWidth + 2 * marginX, screenHeight + 2 * marginY));
      context.translate(marginX, marginY);
      drawnKey = '';
    }
    const { canvas } = context;
    if (key !== drawnKey) {
      drawnKey = key;
      context.clearRect(-marginX, -marginY, canvas.width, canvas.height);
      drawInto(context, draw);
    }
    drawingContext.drawImage(canvas, -marginX, -marginY);
  };
}

/**
 * Clears the canvas and makes it as large as the frame plus `marginX`/`marginY` on each side;
 * screen coordinates stay the same.
 */
function fitToFrame(
  context: CanvasRenderingContext2D,
  marginX = 0,
  marginY = 0,
): CanvasRenderingContext2D {
  context.canvas.width = frame.width + 2 * marginX;
  context.canvas.height = frame.height + 2 * marginY;
  // A resized canvas forgets its settings.
  context.imageSmoothingEnabled = false;
  context.translate(marginX - frame.left, marginY - frame.top);
  return context;
}

/** Keeps the canvas as large as the frame plus the margins, now and when the frame's size changes. */
export function keepFrameSize(
  context: CanvasRenderingContext2D,
  marginX = 0,
  marginY = 0,
): CanvasRenderingContext2D {
  onFrameResize(() => {
    fitToFrame(context, marginX, marginY);
  });
  return fitToFrame(context, marginX, marginY);
}

/** `renderOffscreen` for what fills the frame: to be rendered anew when the frame's size changes. */
export function renderFrameLayer(draw: () => void, marginX = 0, marginY = 0): HTMLCanvasElement {
  const context = fitToFrame(contextOf(createCanvas(1, 1)), marginX, marginY);
  drawInto(context, draw);
  return context.canvas;
}

/** Draws a canvas of the frame's size plus the margins in its place. */
export function drawFrameLayer(layer: HTMLCanvasElement, marginX = 0, marginY = 0): void {
  drawingContext.drawImage(layer, frame.left - marginX, frame.top - marginY);
}

/** Screen coordinates on a canvas of the frame's size, with everything moved by (-x, -y). */
export function setFrameTransform(x = 0, y = 0): void {
  drawingContext.setTransform(1, 0, 0, 1, -frame.left - x, -frame.top - y);
}
