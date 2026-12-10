// The detailed court's turf: grain, patches of lighter and darker pile, sand, and the wear where
// the players stand.
import { courtLength, courtWidth } from '../../config/court.js';
import { courtTurf } from '../../config/materials.js';
import { colors } from '../../config/render.js';
import { paintFloor } from '../../gfx/paint.js';
import type { Position } from '../../utils/geometry.js';
import { hashRandom } from '../../utils/random.js';
import { patchShift, rampOf, toneAt } from '../materials.js';

export function drawTurf(): void {
  const turf = rampOf(colors.court);
  const sand = rampOf(courtTurf.sand);
  paintFloor(0, 0, courtWidth, courtLength, (point, x, y) => {
    const wear = wearAt(point);
    const grain = (hashRandom(x >> 1, y) - 1 / 2) * courtTurf.grain;
    const patch = patchShift(point.x, point.y, courtTurf);
    const isSand = hashRandom(x, y) < courtTurf.sandShare + wear * courtTurf.wornSandShare;
    return toneAt(isSand ? sand : turf, grain + patch + wear * courtTurf.wear, x, y);
  });
}

/** 0..1: how worn the turf is at the point. */
function wearAt(point: Position): number {
  const { wearSpots, wearRadius } = courtTurf;
  return wearSpots.reduce(
    (sum, spot) =>
      sum +
      Math.exp(
        -(((point.x - spot.x) / wearRadius.x) ** 2) - ((point.y - spot.y) / wearRadius.y) ** 2,
      ),
    0,
  );
}
