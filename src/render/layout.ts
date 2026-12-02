import { screenHeight, screenWidth } from '../config/render.js';

// UI element layout, pixels.

export const middleX = screenWidth / 2;
export const padding = 6;
export const lineHeight = 10;

export const hudLayout = {
  row1: 4,
  row2: 14,
  serveDotY: 6,
  serveDotSize: 3,
};

const hintGap = 10;

export const hintY = screenHeight - hintGap;

export const bannerLayout = { width: 140, height: 20, y: 136 };
export const pointMessageLayout = { width: 160, y: 130, heightWithReason: 34, height: 22 };
export const gameOverLayout = { width: 200, y: 112, height: 80 };
export const pauseLayout = { width: 100, height: 28, y: 144 };

export const menuLayout = {
  titleY: 38,
  titleScale: 4,
  subtitleY: 74,
  panelWidth: 200,
  panelY: 92,
  panelHeight: 82,
  itemsY: 100,
  itemStep: 14,
  /** Gap before the settings block. */
  settingsGap: 4,
  cursorGap: 10,
  helpY: 190,
  helpStep: 11,
};
