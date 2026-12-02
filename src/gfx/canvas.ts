import { screenHeight, screenWidth } from '../config/render.js';

/** Current drawing context. All primitives draw here. */
export let drawingContext: CanvasRenderingContext2D;

export function initCanvas(id: string): HTMLCanvasElement {
  const canvas = document.getElementById(id);
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error(`canvas #${id} not found`);
  }
  canvas.width = screenWidth;
  canvas.height = screenHeight;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('2d context is not available');
  }
  drawingContext = context;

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

/** Creates a canvas of screen size and draws into it via draw. */
export function renderOffscreen(draw: () => void): HTMLCanvasElement {
  const offscreen = document.createElement('canvas');
  offscreen.width = screenWidth;
  offscreen.height = screenHeight;
  const previousContext = drawingContext;
  const context = offscreen.getContext('2d');
  if (!context) {
    throw new Error('2d context is not available');
  }
  drawingContext = context;
  try {
    draw();
  } finally {
    drawingContext = previousContext;
  }
  return offscreen;
}
