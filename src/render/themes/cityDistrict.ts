// The district below the rooftop, seen beside it in a wide window: houses of many shapes down on
// the ground, parks, and avenues with trees and lamps; its cars are in cityCars.ts. Everything
// comes from its place on a grid, so a window of another size only shows more or less of it.
import {
  cityDistrict,
  districtHouses,
  districtRoofTops,
  HouseShape,
  type DistrictPalette,
  type HousePart,
} from '../../config/city.js';
import { centerX as courtCenterX } from '../../config/court.js';
import { WallSide } from '../../game/types.js';
import { frame } from '../../gfx/frame.js';
import {
  drawFoliage,
  drawLine,
  drawRectangle,
  fillEllipse,
  fillPolygon,
  type Blob,
} from '../../gfx/primitives.js';
import { floorDepthAt, floorQuad, projectToScreen } from '../../gfx/projection.js';
import { mixColors } from '../../utils/color.js';
import type { Point } from '../../utils/geometry.js';
import { clamp, fullTurn, isBeaconOn, linearInterpolation } from '../../utils/math.js';
import { hashPick, integerHashRandom } from '../../utils/random.js';

/** Independent draws for the same house, window or tree. */
const salts = {
  height: 0,
  park: 1,
  kind: 2,
  wall: 3,
  roof: 4,
  roofTop: 5,
  sign: 6,
  signColor: 7,
  window: 8,
  windowColor: 9,
  share: 10,
  treeX: 11,
  treeY: 12,
  treeRadius: 13,
};
/** Hashes of neighboring rows, houses, walls of a house and storeys of a wall are this far apart. */
const rowStride = 1000;
const houseStride = 100003;
const wallStride = 4096;
const storeyStride = 64;

const roundSides = 14;
/** An octagon's cut corners, a share of its half size. */
const octagonCut = 0.42;
/** The roof inside its parapet, a share of its size. */
const insideParapet = 0.88;
/** Parts at least this wide have something on the roof, a share of the lot. */
const minRoofTopWidth = 0.6;
/** Walls narrower than this have no sign, pixels. */
const minSignWall = 24;

/** Something that lights up in the evening, pixels; `share` is when: the share of the windows lit by then. */
type CityLight = {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  share: number;
};
/** A side of a part that the camera sees: top left, top right, bottom right, bottom left, pixels. */
type Wall = { corners: Point[]; shade: number };
/** A part of a house as the camera sees it; the rectangle and the height of its top, meters. */
type Solid = {
  walls: Wall[];
  top: Point[];
  isPitched: boolean;
  left: number;
  right: number;
  far: number;
  near: number;
  height: number;
};
type House = {
  hash: number;
  near: number;
  solids: Solid[];
  hasRoofTop: boolean;
  sign: Omit<CityLight, 'share'> | null;
  antenna: { foot: Point; top: Point } | null;
};
type Trees = { near: number; blobs: Blob[]; lawn: Point[] | null };

const { ground, avenue, lot, row } = cityDistrict;
/** From an avenue to the next one, m. */
const avenueStep = avenue.width + lot.count * lot.width;
const rowCount = Math.ceil((row.near - row.far) / row.step);
/** The length of the avenues, m. */
export const avenueLength = rowCount * row.step;

/** Houses and trees from the farthest to the nearest. */
let items: (House | Trees)[] = [];
/** The middles of the avenues, m. */
export let avenues: number[] = [];
let lights: CityLight[] = [];
let beacons: Point[] = [];

/** The far edge of the district on screen: above it the skyline shows. */
export const districtTop = Math.round(projectToScreen(0, row.far, ground)[1]);

/** Lays the district out for the frame, `margin` wider on each side; returns its lights. */
export function buildDistrict(margin: number): readonly CityLight[] {
  items = [];
  avenues = [];
  lights = [];
  beacons = [];
  // The far edge is the widest: the most meters fit into the frame there.
  const [meterLeft] = projectToScreen(0, row.far, ground);
  const [meterRight] = projectToScreen(1, row.far, ground);
  const halfWidth = (frame.width / 2 + margin) / (meterRight - meterLeft);
  const lastAvenue = Math.max(0, Math.ceil((halfWidth - avenue.first) / avenueStep));
  for (let index = 0; index <= lastAvenue; index++) {
    const middle = avenue.first + index * avenueStep;
    avenues.push(courtCenterX - middle, courtCenterX + middle);
  }
  avenues.forEach(addLamps);
  // Far rows first, and in a row from the sides to the middle: the near ones hide the far ones.
  for (let rowIndex = 0; rowIndex < rowCount; rowIndex++) {
    addRow(rowIndex, WallSide.Left, lastAvenue, margin);
    addRow(rowIndex, WallSide.Right, lastAvenue, margin);
  }
  return lights;
}

/** Adds a row of the district on one side of the court. */
function addRow(rowIndex: number, side: WallSide, lastAvenue: number, margin: number): void {
  const far = row.far + rowIndex * row.step;
  for (let index = lastAvenue; index >= 0; index--) {
    const middle = avenue.first + index * avenueStep;
    for (let lotIndex = lot.count - 1; lotIndex >= 0; lotIndex--) {
      const column = lot.underRoof + index * lot.count + lotIndex;
      const inner = middle + avenue.width / 2 + lotIndex * lot.width;
      addLot(rowIndex * rowStride + side * (column + 1), far, side, inner, false, margin);
    }
    addAvenueTrees(far, courtCenterX + side * middle, side);
  }
  for (let column = lot.underRoof - 1; column >= 0; column--) {
    const inner = avenue.first - avenue.width / 2 - (lot.underRoof - column) * lot.width;
    addLot(rowIndex * rowStride + side * (column + 1), far, side, inner, true, margin);
  }
}

/** Adds what is on the lot that starts `inner` m from the court's middle on the `side` of it. */
function addLot(
  hash: number,
  far: number,
  side: WallSide,
  inner: number,
  isUnderRoof: boolean,
  margin: number,
): void {
  const x = courtCenterX + side * (inner + lot.width / 2);
  const tallness = isUnderRoof ? 0 : integerHashRandom(hash, salts.height) ** 2;
  const height = Math.min(
    linearInterpolation(lot.minHeight, lot.maxHeight, tallness),
    highestRoofAt(far) - ground,
  );
  const half = (lot.width - lot.gap) / 2;
  const near = far + row.depth;
  const roof = floorQuad(x - half, far, x + half, near, ground + height);
  const roofXs = roof.map(([roofX]) => roofX);
  if (
    roof[0][1] > frame.bottom ||
    Math.max(...roofXs) < frame.left - margin ||
    Math.min(...roofXs) > frame.right + margin
  ) {
    return;
  }
  if (!isUnderRoof && integerHashRandom(hash, salts.park) < cityDistrict.parkChance) {
    addPark(hash, x - half, far, x + half, near);
    return;
  }
  const kinds = height < cityDistrict.tallFrom ? districtHouses.low : districtHouses.tall;
  addHouse(hash, hashPick(kinds, hash, salts.kind), x, far, side, height);
}

function addHouse(
  hash: number,
  parts: readonly HousePart[],
  x: number,
  far: number,
  side: WallSide,
  height: number,
): void {
  const solids = parts.map((part) => solidOf(part, x, far + row.depth / 2, side, height));
  solids.forEach((solid, solidIndex) => {
    hideBehind(solid);
    if (!solid.isPitched) {
      solid.walls.forEach((wall, wallIndex) => {
        addWindows(wall, hash * houseStride + (solidIndex * roundSides + wallIndex) * wallStride);
      });
    }
  });
  const last = solids[solids.length - 1];
  const house: House = {
    hash,
    near: far + row.depth,
    solids,
    hasRoofTop: !last.isPitched && parts[parts.length - 1].width >= minRoofTopWidth,
    sign: signOf(hash, solids[0]),
    antenna: null,
  };
  if (house.sign) {
    const { sign } = house;
    lights = lights.filter(
      ({ x: lightX, y }) =>
        lightX < sign.x - 2 || lightX > sign.x + sign.width || Math.abs(y - sign.y) > sign.height,
    );
    lights.push({ ...sign, share: cityDistrict.sign.litShare });
  }
  if (height > cityDistrict.antenna.minHouse) {
    const middleX = (last.left + last.right) / 2;
    const middleY = (last.far + last.near) / 2;
    const top = projectToScreen(middleX, middleY, last.height + cityDistrict.antenna.height);
    house.antenna = { foot: projectToScreen(middleX, middleY, last.height), top };
    beacons.push(top);
  }
  items.push(house);
}

/** The corners of a part around its center, -1..1: clockwise on screen, seen from above. */
function outlineOf(shape: HousePart['shape']): Point[] {
  if (shape === HouseShape.Round) {
    return Array.from({ length: roundSides }, (_, index): Point => {
      const angle = (index / roundSides) * fullTurn;
      return [Math.cos(angle), Math.sin(angle)];
    });
  }
  if (shape === HouseShape.Octagon) {
    const cut = 1 - octagonCut;
    return [
      [-cut, -1],
      [cut, -1],
      [1, -cut],
      [1, cut],
      [cut, 1],
      [-cut, 1],
      [-1, cut],
      [-1, -cut],
    ];
  }
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
}

/** The part of a house `height` m tall on the lot with its middle at (x, y). */
function solidOf(part: HousePart, x: number, y: number, side: WallSide, height: number): Solid {
  const lotWidth = lot.width - lot.gap;
  const middleX = x + side * part.x * lotWidth;
  const middleY = y + part.y * row.depth;
  const halfWidth = (part.width * lotWidth) / 2;
  const halfDepth = (part.depth * row.depth) / 2;
  const { taperX = 1, taperY = 1 } = part;
  const bottomZ = ground + height * part.from;
  const topZ = ground + height * part.to;
  const outline = outlineOf(part.shape);
  const bottom = outline.map(([outX, outY]) =>
    projectToScreen(middleX + outX * halfWidth, middleY + outY * halfDepth, bottomZ),
  );
  const top = outline.map(([outX, outY]) =>
    projectToScreen(middleX + outX * halfWidth * taperX, middleY + outY * halfDepth * taperY, topZ),
  );
  const { wallShade } = cityDistrict;
  const walls: Wall[] = [];
  outline.forEach(([fromX, fromY], index) => {
    const next = (index + 1) % outline.length;
    const corners = [top[next], top[index], bottom[index], bottom[next]];
    if (isFacingCamera(corners)) {
      const [toX, toY] = outline[next];
      // 1 — the wall faces right, -1 — left.
      const turn = (toY - fromY) / Math.hypot(toX - fromX, toY - fromY);
      walls.push({ corners, shade: wallShade.front + wallShade.turn * turn });
    }
  });
  return {
    walls,
    top,
    isPitched: taperX < 1 || taperY < 1,
    left: middleX - halfWidth * taperX,
    right: middleX + halfWidth * taperX,
    far: middleY - halfDepth * taperY,
    near: middleY + halfDepth * taperY,
    height: topZ,
  };
}

/** Whether the corners go clockwise on screen: those of a wall turned away go the other way. */
function isFacingCamera(corners: readonly Point[]): boolean {
  let doubledArea = 0;
  corners.forEach(([x, y], index) => {
    const [nextX, nextY] = corners[(index + 1) % corners.length];
    doubledArea += x * nextY - nextX * y;
  });
  return doubledArea > 0;
}

/** How high, m, a roof at depth `y` may be to stay under `highestRoof` on screen. */
function highestRoofAt(y: number): number {
  const [, floorY] = projectToScreen(0, y, 0);
  const [, meterY] = projectToScreen(0, y, 1);
  return (floorY - cityDistrict.highestRoof) / (floorY - meterY);
}

/** Drops the lights and the beacons that the part of a house hides. */
function hideBehind({ walls, top }: Solid): void {
  const faces = [...walls.map((wall) => wall.corners), top];
  const xs = faces.flat().map(([x]) => x);
  const ys = faces.flat().map(([, y]) => y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const highest = Math.min(...ys);
  const lowest = Math.max(...ys);
  const isSeen = (x: number, y: number): boolean =>
    x < left ||
    x > right ||
    y < highest ||
    y > lowest ||
    !faces.some((face) => isInside(face, x, y));
  lights = lights.filter((light) => isSeen(light.x, light.y));
  beacons = beacons.filter(([x, y]) => isSeen(x, y));
}

/** Whether the pixel is in the convex polygon: on the same side of all its edges. */
function isInside(polygon: readonly Point[], x: number, y: number): boolean {
  let side = 0;
  for (let index = 0; index < polygon.length; index++) {
    const [fromX, fromY] = polygon[index];
    const [toX, toY] = polygon[(index + 1) % polygon.length];
    const turn = Math.sign((toX - fromX) * (y - fromY) - (toY - fromY) * (x - fromX));
    if (turn * side < 0) {
      return false;
    }
    side = turn || side;
  }
  return true;
}

/** Calls `visit` for every window of the wall: their rows follow its top edge. */
function forEachWindow(
  { corners }: Wall,
  visit: (x: number, y: number, storey: number, column: number) => void,
): void {
  const { window } = cityDistrict;
  const [[left, leftTop], [right, rightTop], [, rightBottom], [, leftBottom]] = corners;
  const columns = Math.floor((right - left) / window.stepX);
  const inset = (right - left - (columns - 1) * window.stepX - window.width) / 2;
  for (let column = 0; column < columns; column++) {
    const x = left + inset + column * window.stepX;
    const along = (x - left) / (right - left);
    const top = linearInterpolation(leftTop, rightTop, along);
    const bottom = Math.min(linearInterpolation(leftBottom, rightBottom, along), frame.bottom);
    for (let storey = 1; top + storey * window.stepY < bottom - 1; storey++) {
      visit(Math.round(x), Math.round(top + storey * window.stepY), storey, column);
    }
  }
}

function addWindows(wall: Wall, wallHash: number): void {
  const { window } = cityDistrict;
  forEachWindow(wall, (x, y, storey, column) => {
    const hash = wallHash + storey * storeyStride + column;
    if (integerHashRandom(hash, salts.window) < window.chance) {
      lights.push({
        x,
        y,
        width: window.width,
        height: 1,
        color: hashPick(window.colors, hash, salts.windowColor),
        share: integerHashRandom(hash, salts.share),
      });
    }
  });
}

/** The neon line along the top of the front, if the house has one. */
function signOf(hash: number, { walls }: Solid): House['sign'] {
  const { sign } = cityDistrict;
  const front = walls.find(({ corners }) => corners[0][1] === corners[1][1]);
  if (!front || integerHashRandom(hash, salts.sign) >= sign.chance) {
    return null;
  }
  const [[left, top], [right]] = front.corners;
  if (right - left < minSignWall) {
    return null;
  }
  const width = Math.round((right - left) * sign.widthShare);
  return {
    x: Math.round((left + right - width) / 2),
    y: Math.round(top) + 2,
    width,
    height: sign.height,
    color: hashPick(sign.colors, hash, salts.signColor),
  };
}

function treeAt(x: number, y: number, hash: number): Blob {
  const { tree } = cityDistrict;
  const [screenX, screenY] = projectToScreen(x, y, ground + tree.height);
  const size = integerHashRandom(hash, salts.treeRadius);
  return {
    x: screenX,
    y: screenY,
    radius: Math.round(linearInterpolation(tree.minRadius, tree.maxRadius, size)),
  };
}

function addPark(hash: number, left: number, far: number, right: number, near: number): void {
  const blobs = Array.from({ length: cityDistrict.tree.perPark }, (_, index) => {
    const treeHash = hash * rowStride + index;
    return treeAt(
      linearInterpolation(left, right, integerHashRandom(treeHash, salts.treeX)),
      linearInterpolation(far, near, integerHashRandom(treeHash, salts.treeY)),
      treeHash,
    );
  });
  items.push({ near, blobs, lawn: floorQuad(left, far, right, near, ground) });
}

/** Trees on both sidewalks of the avenue along the row, the side away from the court first. */
function addAvenueTrees(far: number, x: number, side: WallSide): void {
  const { tree } = cityDistrict;
  const offset = avenue.width / 2 - tree.inset;
  for (const treeX of [x + side * offset, x - side * offset]) {
    const blobs: Blob[] = [];
    for (let y = far; y < far + row.step; y += tree.step) {
      blobs.push(treeAt(treeX, y, Math.round(treeX) * rowStride + y));
    }
    items.push({ near: far + row.depth, blobs, lawn: null });
  }
}

/** The light of street lamps on the ground along both sides of the avenue. */
function addLamps(x: number): void {
  const { lamp } = cityDistrict;
  for (let y = row.far; y < row.near; y += lamp.step) {
    for (const lampX of [x - lamp.offset, x + lamp.offset]) {
      const [screenX, screenY] = projectToScreen(lampX, y, ground);
      lights.push({
        x: Math.round(screenX - lamp.width / 2),
        y: Math.round(screenY),
        width: lamp.width,
        height: 1,
        color: lamp.color,
        share: lamp.litShare,
      });
    }
  }
}

/** How much of the haze's color what stands at depth `y` takes. */
export function hazeAt(y: number): number {
  return cityDistrict.haze * clamp((row.near - y) / (row.near - row.far), 0, 1);
}

/** Draws the ground and the avenues; `margin` is how much wider than the frame the layer is. */
export function drawDistrictGround(palette: DistrictPalette, haze: string, margin: number): void {
  for (let y = districtTop; y < frame.bottom; y++) {
    const color = mixColors(palette.ground, haze, hazeAt(floorDepthAt(y, ground)));
    drawRectangle(frame.left - margin, y, frame.width + 2 * margin, 1, color);
  }
  const drawStrip = (x: number, width: number, color: string): void => {
    for (let far = row.far; far < row.near; far += row.step) {
      const quad = floorQuad(x - width / 2, far, x + width / 2, far + row.step, ground);
      fillPolygon(quad, mixColors(color, haze, hazeAt(far)));
    }
  };
  for (const x of avenues) {
    drawStrip(x, avenue.width, palette.sidewalk);
    drawStrip(x, avenue.roadWidth, palette.road);
    for (let y = row.far; y < row.near; y += 2 * avenue.dash) {
      const color = mixColors(palette.marking, haze, hazeAt(y));
      drawLine(projectToScreen(x, y, ground), projectToScreen(x, y + avenue.dash, ground), color);
    }
  }
}

/** Draws the houses and the trees, the far ones fading into `haze`; the streets are left clear. */
export function drawDistrictHouses(palette: DistrictPalette, haze: string): void {
  for (const item of items) {
    const shade = (color: string): string => mixColors(color, haze, hazeAt(item.near));
    if ('solids' in item) {
      drawHouse(item, palette, shade);
      continue;
    }
    if (item.lawn) {
      fillPolygon(item.lawn, shade(palette.garden));
    }
    drawFoliage(item.blobs, palette.foliage.map(shade));
  }
}

function drawHouse(house: House, palette: DistrictPalette, shade: (color: string) => string): void {
  const wallColor = hashPick(palette.walls, house.hash, salts.wall);
  const roofColor = hashPick(palette.roofs, house.hash, salts.roof);
  const tileColor = hashPick(palette.tiles, house.hash, salts.roof);
  house.solids.forEach((solid, index) => {
    for (const wall of solid.walls) {
      const color = solid.isPitched ? tileColor : wallColor;
      fillPolygon(wall.corners, shade(mixColors(color, palette.shadow, wall.shade)));
      if (!solid.isPitched) {
        const glass = shade(mixColors(color, palette.shadow, wall.shade + cityDistrict.glassShade));
        forEachWindow(wall, (x, y) => {
          drawRectangle(x, y, cityDistrict.window.width, 2, glass);
        });
      }
    }
    if (solid.isPitched) {
      fillPolygon(solid.top, shade(tileColor));
    } else {
      fillPolygon(solid.top, shade(palette.edge));
      fillPolygon(shrink(solid.top, insideParapet), shade(roofColor));
    }
    if (index === 0 && house.sign) {
      const { x, y, width, height } = house.sign;
      drawRectangle(x - 1, y - 1, width + 2, height + 2, shade(palette.shadow));
    }
  });
  if (house.hasRoofTop) {
    drawRoofTop(house, palette, shade);
  }
  if (house.antenna) {
    drawLine(house.antenna.foot, house.antenna.top, shade(palette.edge));
  }
}

/** The polygon made smaller around its middle. */
function shrink(polygon: readonly Point[], share: number): Point[] {
  const middleX = polygon.reduce((sum, [x]) => sum + x, 0) / polygon.length;
  const middleY = polygon.reduce((sum, [, y]) => sum + y, 0) / polygon.length;
  return polygon.map(([x, y]) => [
    linearInterpolation(middleX, x, share),
    linearInterpolation(middleY, y, share),
  ]);
}

/** One of `districtRoofTops` on the topmost part of the house. */
function drawRoofTop(
  { hash, solids }: House,
  palette: DistrictPalette,
  shade: (color: string) => string,
): void {
  const { left, right, far, near, height } = solids[solids.length - 1];
  /** A place on the roof by its shares across and toward the camera. */
  const at = (across: number, along: number): Point =>
    projectToScreen(
      linearInterpolation(left, right, across),
      linearInterpolation(far, near, along),
      height,
    );
  for (const piece of hashPick(districtRoofTops, hash, salts.roofTop)) {
    const color = shade(palette[piece.color]);
    if ('fromX' in piece) {
      const { fromX, fromY, toX, toY } = piece;
      fillPolygon([at(fromX, fromY), at(toX, fromY), at(toX, toY), at(fromX, toY)], color);
      continue;
    }
    const [x, y] = at(piece.across, piece.along);
    if ('radiusX' in piece) {
      fillEllipse(x, y + piece.y, piece.radiusX, piece.radiusY, color);
    } else {
      drawRectangle(x + piece.x, y + piece.y, piece.width, piece.height, color);
    }
  }
}

/** The beacons on the tall houses, each blinking at its own moment. */
export function drawDistrictBeacons(elapsed: number): void {
  const { beacon } = cityDistrict;
  beacons.forEach(([x, y], index) => {
    if (isBeaconOn(elapsed + index * beacon.stagger, beacon.period, beacon.onShare)) {
      drawRectangle(x - 1, y - 1, 2, 2, beacon.color);
    }
  });
}
