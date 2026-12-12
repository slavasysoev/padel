// What the window shows, in the pixels the game is laid out in: the `screenWidth` × `screenHeight`
// screen with the court in the middle, and as much of the world around it as fills the window, up
// to `maxFrame`.
import { maxFrame, screenHeight, screenWidth } from '../config/render.js';

/** The edges are screen coordinates: `left` and `top` are 0 or less. */
export const frame = {
  left: 0,
  top: 0,
  right: screenWidth,
  bottom: screenHeight,
  width: screenWidth,
  height: screenHeight,
};

const resizeListeners: (() => void)[] = [];

/** `listener` runs whenever the frame's size changes: to drop or resize what was drawn for it. */
export function onFrameResize(listener: () => void): void {
  resizeListeners.push(listener);
}

/** Makes the frame cover the window; returns how many times the pixels are enlarged. */
export function fitFrame(windowWidth: number, windowHeight: number): number {
  const fitRatio = Math.min(windowWidth / screenWidth, windowHeight / screenHeight);
  // Integer scale keeps pixels crisp; on small screens we just scale down.
  const scale = fitRatio >= 1 ? Math.floor(fitRatio) : fitRatio;
  // The same on both sides, so that the screen stays in the middle.
  const marginX = Math.min(
    Math.ceil((windowWidth / scale - screenWidth) / 2),
    (maxFrame.width - screenWidth) / 2,
  );
  const marginY = Math.min(
    Math.ceil((windowHeight / scale - screenHeight) / 2),
    (maxFrame.height - screenHeight) / 2,
  );
  const width = screenWidth + 2 * marginX;
  const height = screenHeight + 2 * marginY;
  if (width !== frame.width || height !== frame.height) {
    frame.left = 0 - marginX;
    frame.top = 0 - marginY;
    frame.right = screenWidth + marginX;
    frame.bottom = screenHeight + marginY;
    frame.width = width;
    frame.height = height;
    for (const listener of resizeListeners) {
      listener();
    }
  }
  return scale;
}
