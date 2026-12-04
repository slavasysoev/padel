// The baked world behind the players: the theme's surroundings, the court, the frames of its
// walls (the glass is drawn live, see glass.ts), and the stands in each crowd mood.
import { cameraPan } from '../config/camera.js';
import {
  backWallHeight,
  centerX,
  courtLength,
  courtWidth,
  netY,
  serviceDistance,
  sideGlassLength,
  sideWallHeight,
} from '../config/court.js';
import { colors, screenHeight, screenWidth } from '../config/render.js';
import {
  backgroundSeed,
  backPostStep,
  courtTexture,
  meshPeriod,
  paving,
  sidePostStep,
} from '../config/venue.js';
import { drawingContext, renderOffscreen } from '../gfx/canvas.js';
import { drawLine, drawRectangle, fillPolygon } from '../gfx/primitives.js';
import { floorQuad, projectToScreen, sideWall } from '../gfx/projection.js';
import type { Point } from '../utils/geometry.js';
import { seededRandom } from '../utils/random.js';
import { CrowdMode, drawStands } from './stands.js';
import type { Theme } from './themes/theme.js';

const marginX = cameraPan.marginX;
const marginY = cameraPan.marginY;
/** The edges of the baked world, screen pixels: larger than the screen by the camera pan margin. */
export const backdropEdges = {
  left: -marginX,
  right: screenWidth + marginX,
  bottom: screenHeight + marginY,
};
/** The floor around the court that each theme paves its own way, meters. */
export const pavingEdges = {
  left: -paving.sideMargin,
  right: courtWidth + paving.sideMargin,
  far: -paving.farMargin,
  near: courtLength + paving.nearMargin,
};

/** Lines in the near half are drawn thicker: they are closer. */
const farLineThickness = 1;
const nearLineThickness = 2;
const frameThickness = 2;
/** Posts of the side walls closer than this are drawn thicker. */
const thickPostFromY = 12;

/** Stand mood; 2 background frames are baked for each. */
export const crowdModes: readonly CrowdMode[] = [CrowdMode.Calm, CrowdMode.Tense, CrowdMode.Cheer];
export const crowdFrames = 2;

/** Everything but the stands, baked once per theme. */
const landscapes = new Map<Theme, HTMLCanvasElement>();

/**
 * The world behind the players at the theme's venue for one crowd mood frame. The canvas is
 * larger than the screen by the camera pan margin on each side.
 */
export function buildBackground(theme: Theme, mode: CrowdMode, frame: number): HTMLCanvasElement {
  let landscape = landscapes.get(theme);
  if (!landscape) {
    landscape = renderOffscreen(
      () => {
        drawLandscape(theme);
      },
      marginX,
      marginY,
    );
    landscapes.set(theme, landscape);
  }
  const base = landscape;
  return renderOffscreen(
    () => {
      drawingContext.drawImage(base, -marginX, -marginY);
      drawStands(mode, frame, theme.stands);
    },
    marginX,
    marginY,
  );
}

/** The theme's backdrop, the court with its lines and walls, and what stands beside it. */
function drawLandscape(theme: Theme): void {
  theme.drawBackdrop();
  drawCourtSurface();
  drawLines();
  drawFarWall();
  drawSideWalls();
  theme.drawBesideCourt();
}

function courtStrip(fromY: number, toY: number): Point[] {
  return floorQuad(0, fromY, courtWidth, toY);
}

function drawCourtSurface(): void {
  const random = seededRandom(backgroundSeed);
  fillPolygon(courtStrip(0, courtLength), colors.court);
  for (let y = 0; y < courtLength; y += courtTexture.bandStep) {
    fillPolygon(courtStrip(y, y + courtTexture.bandWidth), colors.courtBand);
  }
  for (let speckle = 0; speckle < courtTexture.speckles; speckle++) {
    const [x, y] = projectToScreen(random() * courtWidth, random() * courtLength, 0);
    drawRectangle(x, y, 1, 1, random() < 1 / 2 ? colors.courtSpeckle : colors.courtBand);
  }
}

function drawLines(): void {
  const farServiceY = netY - serviceDistance;
  const nearServiceY = netY + serviceDistance;
  const line = (fromX: number, fromY: number, toX: number, toY: number): void => {
    const thickness = Math.min(fromY, toY) >= netY ? nearLineThickness : farLineThickness;
    // Thick lines grow right: pull the right side line in so it stays on the court.
    const shift = fromX === courtWidth && toX === courtWidth ? 1 - thickness : 0;
    const from = projectToScreen(fromX, fromY, 0);
    const to = projectToScreen(toX, toY, 0);
    drawLine([from[0] + shift, from[1]], [to[0] + shift, to[1]], colors.lines, thickness);
  };
  line(0, 0, courtWidth, 0);
  line(0, courtLength, courtWidth, courtLength);
  for (const x of [0, courtWidth]) {
    line(x, 0, x, netY);
    line(x, netY, x, courtLength);
  }
  line(0, farServiceY, courtWidth, farServiceY);
  line(0, nearServiceY, courtWidth, nearServiceY);
  line(centerX, farServiceY, centerX, netY);
  line(centerX, netY, centerX, nearServiceY);
}

/** Top rail: a dark bar with a light edge. */
function drawRail(from: Point, to: Point): void {
  drawLine(from, to, colors.wallFrame, frameThickness);
  drawLine(from, to, colors.wallFrameLight);
}

function drawFarWall(): void {
  for (let x = 0; x <= courtWidth; x += backPostStep) {
    drawLine(
      projectToScreen(x, 0, 0),
      projectToScreen(x, 0, backWallHeight),
      colors.wallFrame,
      frameThickness,
    );
  }
  drawRail(projectToScreen(0, 0, backWallHeight), projectToScreen(courtWidth, 0, backWallHeight));
}

function drawSideWalls(): void {
  // Glass at the back lines, chain-link mesh in the middle.
  const meshFromY = sideGlassLength;
  const meshToY = courtLength - sideGlassLength;
  for (const x of [0, courtWidth]) {
    fillPolygon(
      sideWall(x, meshFromY, meshToY, sideWallHeight),
      colors.wallFrame,
      (pixelX, pixelY) =>
        (pixelX + pixelY) % meshPeriod === 0 && (pixelX - pixelY) % meshPeriod === 0,
    );
    for (let y = 0; y <= courtLength; y += sidePostStep) {
      drawLine(
        projectToScreen(x, y, 0),
        projectToScreen(x, y, sideWallHeight),
        colors.wallFrame,
        y > thickPostFromY ? frameThickness : 1,
      );
    }
    drawRail(
      projectToScreen(x, 0, sideWallHeight),
      projectToScreen(x, courtLength, sideWallHeight),
    );
    drawLine(projectToScreen(x, 0, 0), projectToScreen(x, courtLength, 0), colors.wallFrame);
  }
}
