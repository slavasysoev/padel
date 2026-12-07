// The cars and buses on the avenues of the district below the rooftop: drawn live between the
// streets and the houses, which hide those behind them.
import { cityDistrict, districtCars } from '../../config/city.js';
import { frame } from '../../gfx/frame.js';
import { drawRectangle, fillPolygon } from '../../gfx/primitives.js';
import { floorQuad, projectToScreen } from '../../gfx/projection.js';
import { mixColors } from '../../utils/color.js';
import { modulo } from '../../utils/math.js';
import { hashPick, integerHashRandom } from '../../utils/random.js';
import { avenueLength, avenues, hazeAt } from './cityDistrict.js';

/** Independent draws for the same car. */
const salts = { place: 0, color: 1, bus: 2 };
/** Hashes of neighboring avenues and lanes are this far apart. */
const avenueStride = 1000;
const laneStride = 100;

const { ground } = cityDistrict;

/** Draws the cars `elapsed` s into the match; `lit` of the windows are lit, 0..1. */
export function drawCityCars(elapsed: number, lit: number, shadow: string): void {
  const count = Math.floor(avenueLength / districtCars.gap);
  const step = avenueLength / count;
  for (const avenueX of avenues) {
    districtCars.lanes.forEach(({ offset, speed }, laneIndex) => {
      // They keep to the right: those right of the middle drive away from the camera.
      for (const direction of [-1, 1]) {
        const laneHash =
          Math.round(avenueX) * avenueStride + direction * (laneIndex + 1) * laneStride;
        for (let index = 0; index < count; index++) {
          const hash = laneHash + index;
          const place = index + integerHashRandom(hash, salts.place) * districtCars.jitter;
          const travelled = modulo(place * step + direction * speed * elapsed, avenueLength);
          const y = cityDistrict.row.far + travelled;
          drawCar(hash, avenueX - direction * offset, y, direction < 0, lit, shadow);
        }
      }
    });
  }
}

/** A car or a bus in the middle of its lane at `x`, its end toward the camera at `y`. */
function drawCar(
  hash: number,
  x: number,
  y: number,
  isLeaving: boolean,
  lit: number,
  shadow: string,
): void {
  const isBus = integerHashRandom(hash, salts.bus) < districtCars.busChance;
  const { width, length, height } = isBus ? districtCars.bus : districtCars.car;
  const left = x - width / 2;
  const right = x + width / 2;
  const far = y - length;
  const [bottomLeft, bottomY] = projectToScreen(left, y, ground);
  const [bottomRight] = projectToScreen(right, y, ground);
  const [, farY] = projectToScreen(x, far, ground + height);
  const pixelWidth = Math.round(bottomRight - bottomLeft);
  if (
    bottomRight < frame.left - 2 * pixelWidth ||
    bottomLeft > frame.right + 2 * pixelWidth ||
    farY > frame.bottom
  ) {
    return;
  }
  const carColor = hashPick(districtCars.colors, hash, salts.color);
  const dayColor = isBus ? districtCars.busColor : carColor;
  const color = mixColors(dayColor, shadow, Math.max(districtCars.nightShade * lit, hazeAt(y)));
  const sideColor = mixColors(color, shadow, districtCars.sideShade);
  const isLit = lit > districtCars.litShare;
  if (isLit && !isLeaving) {
    fillPolygon(floorQuad(left, y, right, y + districtCars.beamLength, ground), districtCars.beam);
  }
  // The sides show from under the top, which is shifted up by the height.
  const top = floorQuad(left, far, right, y, ground + height);
  const topY = top[2][1];
  fillPolygon(floorQuad(left, far, right, y, ground), sideColor);
  drawRectangle(bottomLeft, topY, pixelWidth, Math.max(1, Math.round(bottomY - topY)), sideColor);
  fillPolygon(top, color);
  if (isBus) {
    drawRectangle(bottomLeft + 1, topY + 1, pixelWidth - 2, 2, districtCars.glass);
  } else {
    const { cabinFrom, cabinTo, cabinHeight } = districtCars.car;
    const cabinFar = y - length * cabinTo;
    const cabinNear = y - length * cabinFrom;
    const hoodZ = ground + height;
    fillPolygon(floorQuad(left, cabinFar, right, cabinNear, hoodZ), districtCars.glass);
    fillPolygon(floorQuad(left, cabinFar, right, cabinNear, hoodZ + cabinHeight), color);
  }
  if (isLit) {
    const lamp = isLeaving ? districtCars.tailLight : districtCars.headlight;
    drawRectangle(bottomLeft, bottomY - 2, 2, 1, lamp);
    drawRectangle(bottomLeft + pixelWidth - 2, bottomY - 2, 2, 1, lamp);
  }
}
