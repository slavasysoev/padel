// The grounds of the club beside the stands: a second court with a path, the clubhouse with its
// terrace, flower beds and lamps. Baked with the landscape, but for what moves (the trees, the
// flag, the sprinkler, the butterflies) and what is lit at night.
import { cameraPan } from '../../config/camera.js';
import {
  butterflies,
  clubBenches,
  clubFlag,
  clubhouse,
  clubLamps,
  clubPaths,
  flowerBeds,
  pathJointStep,
  secondCourt,
  sprinkler,
  terrace,
} from '../../config/club.js';
import { courtLength, courtWidth, netHeight, netY, serviceDistance } from '../../config/court.js';
import { colors } from '../../config/render.js';
import { courtTexture, meshPeriod } from '../../config/venue.js';
import { drawFrameLayer, drawingContext, renderFrameLayer } from '../../gfx/canvas.js';
import { onFrameResize } from '../../gfx/frame.js';
import {
  drawLine,
  drawOutline,
  drawRectangle,
  fillCircle,
  fillEllipse,
  fillPolygon,
  type Blob,
} from '../../gfx/primitives.js';
import { floorQuad, frontPanel, projectToScreen, sidePanel } from '../../gfx/projection.js';
import type { Point } from '../../utils/geometry.js';
import { blinkFrame, fullTurn, linearInterpolation, modulo } from '../../utils/math.js';
import { integerHashRandom } from '../../utils/random.js';
import { nearFloorEdge } from '../court/background.js';
import { bakeEllipseGlow, light } from '../court/lighting.js';
import { drawLawnTrees, drawTreeShadows } from './clubTrees.js';
import { drawLeaves } from './leaves.js';

/** Independent draws for the same bush or flower. */
const salts = { x: 0, y: 1, radius: 2, flowerX: 3, flowerY: 4 };
const flowerStride = 16;
const bedStride = 1000;
/** Sizes, pixels; a round table's top is flattened by the view. */
const lampHead = 3;
const ballShadowWidth = 3;
const stoolRadius = 4;
const tableFlatness = 0.33;
/** Butterflies rise and sink this many times for each turn around their place, and drift sideways. */
const flutter = { up: 2.3, along: 0.8 };
/** They are gone once the floodlights shine this much. */
const butterflyLight = 0.5;

/** What is lit at night, at full strength. */
let lampLayer: HTMLCanvasElement | null = null;
onFrameResize(() => {
  lampLayer = null;
});

/** Everything that stands still, the far things first. */
export function drawGrounds(): void {
  clubPaths.forEach(drawPath);
  drawTreeShadows();
  drawSecondCourt();
  drawClubhouse();
  drawTerrace();
  flowerBeds.beds.forEach(drawFlowerBed);
  for (let index = 0; index < clubBenches.count; index++) {
    drawBench(clubBenches.firstY + index * clubBenches.step);
  }
  for (const { x, y } of clubLamps.places) {
    const [footX, footY] = projectToScreen(x, y, 0);
    const [, topY] = projectToScreen(x, y, clubLamps.height);
    fillEllipse(footX, footY, 2, 1, colors.shadow);
    drawRectangle(footX, topY, 1, Math.round(footY - topY), colors.wallFrame);
    drawRectangle(footX - 2, topY - 1, lampHead + 2, 1, colors.wallFrame);
    drawRectangle(footX - 1, topY, lampHead, lampHead, clubLamps.unlit);
  }
  const { x, y, poleHeight } = clubFlag;
  drawLine(projectToScreen(x, y, 0), projectToScreen(x, y, poleHeight), colors.flagPole);
}

/** Across the stones the joints run every `pathJointStep` m. */
function drawPath({ fromX, toX, fromY, toY }: (typeof clubPaths)[number]): void {
  const near = toY ?? nearFloorEdge(0);
  fillPolygon(floorQuad(fromX, fromY, toX, near), colors.paving);
  if (toX - fromX > near - fromY) {
    for (let x = fromX; x < toX; x += pathJointStep) {
      drawLine(projectToScreen(x, fromY, 0), projectToScreen(x, near, 0), colors.pavingJoint);
    }
  } else {
    for (let y = fromY; y < near; y += pathJointStep) {
      drawLine(projectToScreen(fromX, y, 0), projectToScreen(toX, y, 0), colors.pavingJoint);
    }
  }
  const [, far, right, left] = floorQuad(fromX, fromY, toX, near);
  drawLine(left, projectToScreen(fromX, fromY, 0), colors.pavingJoint);
  drawLine(right, far, colors.pavingJoint);
  drawLine(left, right, colors.pavingJoint);
}

function drawSecondCourt(): void {
  const { left, margin, wallHeight, postStep } = secondCourt;
  const palette = secondCourt.colors;
  const right = left + courtWidth;
  const middle = left + courtWidth / 2;
  const line = (fromX: number, fromY: number, toX: number, toY: number): void => {
    drawLine(projectToScreen(fromX, fromY, 0), projectToScreen(toX, toY, 0), palette.lines);
  };
  fillPolygon(
    floorQuad(left - margin, -margin / 2, right + margin, courtLength + margin),
    colors.paving,
  );
  fillPolygon(floorQuad(left, 0, right, courtLength), palette.surface);
  for (let y = 0; y < courtLength; y += courtTexture.bandStep) {
    fillPolygon(floorQuad(left, y, right, y + courtTexture.bandWidth), palette.band);
  }
  for (const y of [0, netY - serviceDistance, netY + serviceDistance, courtLength]) {
    line(left, y, right, y);
  }
  line(left, 0, left, courtLength);
  line(right, 0, right, courtLength);
  line(middle, netY - serviceDistance, middle, netY + serviceDistance);
  for (const ball of secondCourt.balls) {
    const [x, y] = projectToScreen(ball.x, ball.y, 0);
    drawRectangle(x, y, ballShadowWidth, 1, colors.shadow);
    drawRectangle(x, y - 2, 2, 2, secondCourt.ballColor);
  }

  const wallAcross = (y: number): void => {
    const corners = frontPanel(left, right, y, 0, wallHeight);
    fillPolygon(corners, palette.glass);
    for (let x = left; x <= right; x += postStep) {
      drawLine(projectToScreen(x, y, 0), projectToScreen(x, y, wallHeight), colors.wallFrame);
    }
    drawLine(corners[0], corners[1], colors.wallFrameLight);
  };
  const wallAlong = (x: number): void => {
    const corners = sidePanel(x, 0, courtLength, 0, wallHeight);
    fillPolygon(
      corners,
      palette.mesh,
      (pixelX, pixelY) => modulo(pixelX + pixelY, meshPeriod) === 0,
    );
    for (let y = 0; y <= courtLength; y += postStep) {
      drawLine(projectToScreen(x, y, 0), projectToScreen(x, y, wallHeight), colors.wallFrame);
    }
    drawLine(corners[0], corners[1], colors.wallFrameLight);
  };
  wallAcross(0);
  wallAlong(left);
  const net = frontPanel(left, right, netY, 0, netHeight);
  fillPolygon(net, palette.net);
  drawLine(net[0], net[1], palette.lines);
  wallAlong(right);
  wallAcross(courtLength);
}

function middleOf(from: Point, to: Point): Point {
  return [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
}

function drawWindow(corners: Point[]): void {
  const { glass, glassLight, trim } = clubhouse.colors;
  fillPolygon(corners, glass);
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  fillPolygon([topLeft, middleOf(topLeft, topRight), bottomLeft], glassLight);
  drawLine(middleOf(topLeft, topRight), middleOf(bottomLeft, bottomRight), trim);
  drawOutline(corners, trim);
}

function frontWindows(): Point[][] {
  const { near, windowBottom, windowTop } = clubhouse;
  return clubhouse.windows.map(({ fromX, toX }) =>
    frontPanel(fromX, toX, near, windowBottom, windowTop),
  );
}

function drawClubhouse(): void {
  const { left, right, far, near, wallHeight, ridgeHeight, overhang, plinth, door } = clubhouse;
  const palette = clubhouse.colors;
  const ridgeY = (far + near) / 2;
  fillPolygon(sidePanel(left, far, near, 0, wallHeight), palette.side);
  fillPolygon(
    [
      projectToScreen(left, far, wallHeight),
      projectToScreen(left, ridgeY, ridgeHeight),
      projectToScreen(left, near, wallHeight),
    ],
    palette.side,
  );
  fillPolygon(frontPanel(left, right, near, 0, wallHeight), palette.wall);
  fillPolygon(sidePanel(left, far, near, 0, plinth), palette.plinth);
  fillPolygon(frontPanel(left, right, near, 0, plinth), palette.plinth);
  frontWindows().forEach(drawWindow);
  for (const { fromY, toY } of clubhouse.sideWindows) {
    drawWindow(sidePanel(left, fromY, toY, clubhouse.windowBottom, clubhouse.windowTop));
  }
  const doorPanel = frontPanel(door.fromX, door.toX, near, 0, door.top);
  fillPolygon(doorPanel, palette.door);
  drawOutline(doorPanel, palette.trim);
  const doorMiddle = (door.fromX + door.toX) / 2;
  drawLine(
    projectToScreen(doorMiddle, near, 0),
    projectToScreen(doorMiddle, near, door.top),
    palette.trim,
  );

  // The front slope; the back one is turned away from the camera.
  const eaves = near + overhang;
  const roofLeft = left - overhang;
  const roofRight = right + overhang;
  const onRoof = (x: number, down: number): Point =>
    projectToScreen(
      x,
      linearInterpolation(ridgeY, eaves, down),
      linearInterpolation(ridgeHeight, wallHeight - overhang / 2, down),
    );
  const slope = [
    onRoof(roofLeft, 0),
    onRoof(roofRight, 0),
    onRoof(roofRight, 1),
    onRoof(roofLeft, 1),
  ];
  fillPolygon(slope, palette.roof);
  const { tileRow, tileStep } = clubhouse;
  const rows = Math.round(1 / tileRow);
  for (let row = 0; row < rows; row++) {
    const down = row * tileRow;
    drawLine(onRoof(roofLeft, down), onRoof(roofRight, down), palette.roofDark);
    for (let x = roofLeft + ((row % 2) * tileStep) / 2; x < roofRight; x += tileStep) {
      drawLine(onRoof(x, down), onRoof(x, down + tileRow), palette.roofDark);
    }
  }
  drawLine(slope[0], slope[1], palette.roofEdge, 2);
  drawLine(slope[3], slope[0], palette.roofEdge, 2);
  drawLine(slope[3], slope[2], palette.trim, 2);

  const { chimney } = clubhouse;
  const chimneyLeft = chimney.x - chimney.width / 2;
  const chimneyNear = ridgeY + chimney.width / 2;
  const chimneyBottom = ridgeHeight - chimney.width / 2;
  fillPolygon(
    sidePanel(chimneyLeft, ridgeY - chimney.width / 2, chimneyNear, chimneyBottom, chimney.top),
    palette.chimneySide,
  );
  const chimneyFront = frontPanel(
    chimneyLeft,
    chimneyLeft + chimney.width,
    chimneyNear,
    chimneyBottom,
    chimney.top,
  );
  fillPolygon(chimneyFront, palette.chimney);
  drawLine(chimneyFront[0], chimneyFront[1], palette.trim, 2);
}

function drawTerrace(): void {
  const { near, plankStep, deck, plank, edge, tables } = terrace;
  const { left, right, near: far } = clubhouse;
  fillPolygon(floorQuad(left, far, right, near), deck);
  for (let y = far + plankStep; y < near; y += plankStep) {
    drawLine(projectToScreen(left, y, 0), projectToScreen(right, y, 0), plank);
  }
  drawLine(projectToScreen(left, near, 0), projectToScreen(right, near, 0), edge, 2);
  drawLine(projectToScreen(left, far, 0), projectToScreen(left, near, 0), edge);
  for (const table of tables) {
    drawTable(table.x, table.y);
    drawParasol(table);
  }
}

function drawTable(x: number, y: number): void {
  const { tableRadius, tableHeight, stoolOffset, tableColor, stoolColor } = terrace;
  const [footX, footY] = projectToScreen(x, y, 0);
  const [, topY] = projectToScreen(x, y, tableHeight);
  const radius = Math.round(projectToScreen(x + tableRadius, y, 0)[0] - footX);
  fillEllipse(footX, footY, 2 * radius, radius, colors.shadow);
  for (const side of [-1, 1]) {
    const [stoolX, stoolY] = projectToScreen(x + side * stoolOffset, y, tableHeight / 2);
    drawRectangle(stoolX - 2, stoolY, 1, Math.round(footY - stoolY), terrace.edge);
    drawRectangle(stoolX + 2, stoolY, 1, Math.round(footY - stoolY), terrace.edge);
    fillEllipse(stoolX, stoolY, stoolRadius, 1, stoolColor);
  }
  const radiusY = Math.round(radius * tableFlatness);
  drawRectangle(footX, topY, 1, Math.round(footY - topY), terrace.edge);
  fillEllipse(footX, topY + 1, radius, radiusY, terrace.edge);
  fillEllipse(footX, topY, radius, radiusY, tableColor);
}

/** A cone of two colors in turn. */
function drawParasol({ x, y, isRed }: (typeof terrace.tables)[number]): void {
  const { parasol, parasolColors } = terrace;
  const tip = projectToScreen(x, y, parasol.top);
  const rim = Array.from({ length: parasol.sides }, (_, index): Point => {
    const angle = (index / parasol.sides) * fullTurn;
    return projectToScreen(
      x + Math.cos(angle) * parasol.radius,
      y + Math.sin(angle) * parasol.radius,
      parasol.rim,
    );
  });
  drawLine(tip, projectToScreen(x, y, 0), colors.flagPole);
  const main = isRed ? parasolColors.red : parasolColors.blue;
  rim.forEach((corner, index) => {
    const color = index % 2 === 0 ? main : parasolColors.white;
    fillPolygon([tip, corner, rim[(index + 1) % rim.length]], color);
  });
  drawRectangle(tip[0], tip[1] - 2, 1, 2, colors.flagPole);
}

function drawFlowerBed(
  { fromX, toX, fromY, toY }: (typeof flowerBeds.beds)[number],
  bedIndex: number,
): void {
  const { step, minRadius, maxRadius, flowersPerBush } = flowerBeds;
  const bushes: Blob[] = [];
  for (let y = fromY; y <= toY; y += step) {
    for (let x = fromX; x <= toX; x += step) {
      const hash = bedIndex * bedStride + bushes.length;
      const bushX = x + (integerHashRandom(hash, salts.x) * step) / 2;
      const bushY = y + (integerHashRandom(hash, salts.y) * step) / 2;
      const radius = linearInterpolation(
        minRadius,
        maxRadius,
        integerHashRandom(hash, salts.radius),
      );
      const [screenX, screenY] = projectToScreen(bushX, bushY, radius);
      const [edgeX] = projectToScreen(bushX + radius, bushY, radius);
      bushes.push({ x: screenX, y: screenY, radius: Math.round(edgeX - screenX) });
    }
  }
  drawLeaves(bushes, colors.hedge[2]);
  bushes.forEach((bush, bushIndex) => {
    for (let index = 0; index < flowersPerBush; index++) {
      const hash = (bedIndex * bedStride + bushIndex) * flowerStride + index;
      const x = bush.x + (integerHashRandom(hash, salts.flowerX) * 2 - 1) * bush.radius;
      const y = bush.y - integerHashRandom(hash, salts.flowerY) * bush.radius;
      drawRectangle(x, y, 1, 1, colors.flowers[(bushIndex + (index % 2)) % colors.flowers.length]);
    }
  });
}

function drawBench(y: number): void {
  const { x, length, depth, seat, back } = clubBenches;
  const near = y + length;
  const front = x + depth;
  fillPolygon(floorQuad(x, y, front, near), colors.shadow);
  fillPolygon(sidePanel(x, y, near, seat, back), colors.woodLight);
  for (const legY of [y, near]) {
    drawLine(projectToScreen(front, legY, 0), projectToScreen(front, legY, seat), colors.woodDark);
    drawLine(projectToScreen(x, legY, 0), projectToScreen(x, legY, back), colors.woodDark);
  }
  fillPolygon(floorQuad(x, y, front, near, seat), colors.wood);
  drawLine(projectToScreen(front, y, seat), projectToScreen(front, near, seat), colors.woodDark);
}

/** What moves on the grounds, `elapsed` s into the match. */
export function drawGroundsMotion(elapsed: number): void {
  drawFlag(elapsed);
  drawSprinkler(elapsed);
  drawLawnTrees(elapsed);
  if (light.floodlights < butterflyLight) {
    drawButterflies(elapsed);
  }
}

function drawFlag(elapsed: number): void {
  const { width, stripes, stripeHeight, wave } = clubFlag;
  const [poleX, topY] = projectToScreen(clubFlag.x, clubFlag.y, clubFlag.poleHeight);
  for (let column = 0; column < width; column++) {
    const phase = (column / wave.length) * fullTurn - elapsed * wave.speed;
    // At the pole the cloth is held.
    const drop = wave.amplitude * Math.sin(phase) * Math.min(1, (2 * column) / width);
    stripes.forEach((color, index) => {
      drawRectangle(poleX + 1 + column, topY + drop + index * stripeHeight, 1, stripeHeight, color);
    });
  }
}

function drawSprinkler(elapsed: number): void {
  const { x, y, jets, drops, reach, height, turnSpeed, flow, color } = sprinkler;
  for (let jet = 0; jet < jets; jet++) {
    for (let drop = 0; drop < drops; drop++) {
      const along = modulo(elapsed * flow + drop / drops, 1);
      // A drop keeps the way the jet pointed when it left.
      const angle = (elapsed - along / flow) * turnSpeed + (jet / jets) * fullTurn;
      const [dropX, dropY] = projectToScreen(
        x + Math.cos(angle) * along * reach,
        y + Math.sin(angle) * along * reach,
        height * (1 - (2 * along - 1) ** 2),
      );
      drawRectangle(dropX, dropY, 1, 1 + (drop % 2), color);
    }
  }
  const [footX, footY] = projectToScreen(x, y, 0);
  drawRectangle(footX - 1, footY - 2, 2, 2, colors.wallFrame);
}

function drawButterflies(elapsed: number): void {
  const { radius, height, speed, flaps } = butterflies;
  butterflies.places.forEach((place, index) => {
    const angle = elapsed * speed + index * 2;
    const [x, y] = projectToScreen(
      place.x + Math.cos(angle) * radius,
      place.y + Math.sin(angle * flutter.along) * radius,
      height * (1 + Math.sin(angle * flutter.up) / 2),
    );
    const isOpen = blinkFrame(elapsed + index / flaps / 2, flaps) === 0;
    const color = butterflies.colors[index];
    drawRectangle(x - 1, y - 1, 1, 2, color);
    drawRectangle(x, y, 1, 1, colors.outline);
    if (isOpen) {
      drawRectangle(x + 1, y - 1, 1, 2, color);
    }
  });
}

/** The windows of the clubhouse and the lamps, coming on with the floodlights. */
export function drawGroundsLamps(): void {
  if (light.floodlights <= 0) {
    return;
  }
  const { marginX, marginY } = cameraPan;
  lampLayer ??= renderFrameLayer(drawLitLamps, marginX, marginY);
  drawingContext.globalAlpha = light.floodlights;
  drawFrameLayer(lampLayer, marginX, marginY);
  drawingContext.globalAlpha = 1;
}

function drawLitLamps(): void {
  const { litWindow, litBulb, trim } = clubhouse.colors;
  const { pool, places, height, lit, glowRadius } = clubLamps;
  // Not those of the side: the big tree stands in front of them.
  for (const corners of frontWindows()) {
    fillPolygon(corners, litWindow);
    const [topLeft, topRight, bottomRight, bottomLeft] = corners;
    drawLine(middleOf(topLeft, topRight), middleOf(bottomLeft, bottomRight), trim);
  }
  // The parasols stand in front of the windows.
  drawingContext.globalCompositeOperation = 'destination-out';
  terrace.tables.forEach(drawParasol);
  drawingContext.globalCompositeOperation = 'source-over';
  const { left, right, near, overhang, wallHeight, bulbStep } = clubhouse;
  for (let x = left - overhang; x <= right + overhang; x += bulbStep) {
    const [bulbX, bulbY] = projectToScreen(x, near + overhang, wallHeight - overhang / 2);
    drawRectangle(bulbX, bulbY + 2, 2, 2, litBulb);
  }
  const { glowColor, glowAlpha, glowLevels } = clubLamps;
  const glow = bakeEllipseGlow(glowRadius, glowRadius, glowColor, glowAlpha, glowLevels);
  const poolGlow = bakeEllipseGlow(pool.radiusX, pool.radiusY, glowColor, pool.alpha, glowLevels);
  for (const { x, y } of places) {
    const [footX, footY] = projectToScreen(x, y, 0);
    const [, topY] = projectToScreen(x, y, height);
    drawingContext.drawImage(
      poolGlow,
      Math.round(footX) - pool.radiusX,
      Math.round(footY) - pool.radiusY,
    );
    drawingContext.drawImage(
      glow,
      Math.round(footX) - glowRadius,
      Math.round(topY) + 1 - glowRadius,
    );
    fillCircle(footX, topY + 1, 1, lit);
  }
}
