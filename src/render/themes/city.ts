// The city rooftop: the court stands on a rubber deck on a tower's roof, a glass railing round it
// and the skyline beyond. Lamp poles stand where the club has its masts, air conditioning units in
// the corners.
import { courtLength, courtWidth } from '../../config/court.js';
import { cityColors, cityLight } from '../../config/city.js';
import { colors } from '../../config/render.js';
import { floodlightMasts, groundFarY, paving } from '../../config/venue.js';
import { drawLine, drawRectangle, fillEllipse, fillPolygon } from '../../gfx/primitives.js';
import { floorQuad, projectToScreen } from '../../gfx/projection.js';
import { cornerShift, nearFloorEdge, pavingEdges } from '../court/background.js';
import { drawLampBank } from '../court/lighting.js';
import { citySkyImage } from './citySky.js';
import type { Theme } from './theme.js';

/**
 * The roof just past the stands, meters: beyond its edges the city shows. Its seams run across
 * every `seamStep`; a glass railing `railHeight` tall runs round it, posts every `postStep`.
 */
/** How far the roof reaches past the side walls and the near back wall, meters. */
const roofSideMargin = 6;
const roofNearMargin = 4;
const roof = {
  left: -roofSideMargin,
  right: courtWidth + roofSideMargin,
  far: groundFarY,
  near: courtLength + roofNearMargin,
  seamStep: 3,
  railHeight: 1.1,
  postStep: 2,
};

/** Air conditioning units in the bottom corners, back to front, pixels, for a frame that is just the screen. */
const units = [
  { x: 4, y: 296, width: 46, height: 30 },
  { x: -8, y: 322, width: 64, height: 42 },
  { x: 590, y: 290, width: 50, height: 32 },
  { x: 574, y: 320, width: 70, height: 44 },
];
const unitTopHeight = 3;
const unitShadeWidth = 4;
/** The fan grill: a ring of slats on the unit's face, its radius a share of the unit's height. */
const grillShare = 0.32;
const grillSlatStep = 2;

export const cityTheme: Theme = {
  lightCycle: cityLight,
  stands: {
    main: cityColors.standMain,
    light: cityColors.standLight,
    dark: cityColors.standDark,
    shadow: cityColors.standShadow,
    end: cityColors.standEnd,
  },
  walls: { frame: cityColors.wallFrame, light: cityColors.wallFrameLight },
  isDetailed: false,
  drawBackdrop: () => {
    drawRoof();
    drawDeck();
  },
  drawBesideCourt: () => {
    drawPoles();
  },
  drawForeground: drawUnits,
  skyImage: citySkyImage,
};

/** The roofing with seams across it, and the glass railing round it: only its rail and posts show. */
function drawRoof(): void {
  // A post further than the floor is seen: the railing is above it and leaves the frame later.
  const near = nearFloorEdge(roof.near - roof.postStep) + roof.postStep;
  fillPolygon(floorQuad(roof.left, roof.far, roof.right, near), cityColors.roof);
  for (let y = roof.far + roof.seamStep; y < near; y += roof.seamStep) {
    drawLine(
      projectToScreen(roof.left, y, 0),
      projectToScreen(roof.right, y, 0),
      cityColors.roofSeam,
    );
  }
  const post = (x: number, y: number): void => {
    drawLine(projectToScreen(x, y, 0), projectToScreen(x, y, roof.railHeight), cityColors.railPost);
  };
  for (let x = roof.left; x <= roof.right; x += roof.postStep) {
    post(x, roof.far);
  }
  for (const x of [roof.left, roof.right]) {
    for (let y = roof.far + roof.postStep; y <= near; y += roof.postStep) {
      post(x, y);
    }
    drawLine(
      projectToScreen(x, roof.far, roof.railHeight),
      projectToScreen(x, near, roof.railHeight),
      cityColors.rail,
    );
  }
  drawLine(
    projectToScreen(roof.left, roof.far, roof.railHeight),
    projectToScreen(roof.right, roof.far, roof.railHeight),
    cityColors.rail,
  );
}

/** The rubber deck under the court, with joints across it beside the court. */
function drawDeck(): void {
  const { left: outerLeft, right: outerRight, far: farY, near: nearY } = pavingEdges();
  fillPolygon(floorQuad(outerLeft, farY, outerRight, nearY), cityColors.deck);
  for (let y = paving.jointStart; y < nearY - 1; y += paving.jointStep) {
    drawLine(projectToScreen(outerLeft, y, 0), projectToScreen(0, y, 0), cityColors.deckJoint);
    drawLine(
      projectToScreen(courtWidth, y, 0),
      projectToScreen(outerRight, y, 0),
      cityColors.deckJoint,
    );
  }
}

/** Steel poles with lamp banks on top, where the club has its masts. */
function drawPoles(): void {
  for (const mast of floodlightMasts.masts) {
    const height = mast.footY - mast.topY;
    drawRectangle(mast.x - 1, mast.topY, 2, height, cityColors.pole);
    drawRectangle(mast.x - 1, mast.topY, 1, height, cityColors.poleLight);
    drawLampBank(mast, cityColors.pole);
  }
}

/** Boxy units with a lit top, a shaded side and a round fan grill on the face. */
function drawUnits(): void {
  for (const unit of units) {
    const { x, width, height } = unit;
    // Only down: at the sides of a wide frame there is no roof to stand on.
    const y = unit.y + cornerShift(x)[1];
    drawRectangle(x - 1, y - 1, width + 2, height + 2, colors.outline);
    drawRectangle(x, y, width, height, cityColors.unit);
    drawRectangle(x, y, width, unitTopHeight, cityColors.unitTop);
    drawRectangle(
      x + width - unitShadeWidth,
      y + unitTopHeight,
      unitShadeWidth,
      height - unitTopHeight,
      cityColors.unitShade,
    );
    const radius = Math.round(height * grillShare);
    const centerX = x + Math.round(width / 2) - unitShadeWidth / 2;
    const centerY = y + Math.round((height + unitTopHeight) / 2);
    fillEllipse(centerX, centerY, radius, radius, cityColors.grill);
    for (let slatY = centerY - radius + 1; slatY < centerY + radius; slatY += grillSlatStep) {
      const halfWidth = Math.round(Math.sqrt(radius * radius - (slatY - centerY) ** 2)) - 1;
      drawRectangle(centerX - halfWidth, slatY, 2 * halfWidth + 1, 1, cityColors.grillLight);
    }
  }
}
