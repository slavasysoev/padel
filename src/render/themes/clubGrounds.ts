// The grounds of the club beside the stands: a second court with a path, the clubhouse with its
// terrace, flower beds and lamps, in the backdrop picture. Drawn here is what moves: the trees, the
// flag, the sprinkler, the butterflies.
import { butterflies, clubFlag, sprinkler } from '../../config/club.js';
import { colors } from '../../config/render.js';
import { drawRectangle } from '../../gfx/primitives.js';
import { projectToScreen } from '../../gfx/projection.js';
import { blinkFrame, fullTurn, modulo } from '../../utils/math.js';
import { light } from '../court/lighting.js';
import { drawLawnTrees } from './clubTrees.js';

/** Butterflies rise and sink this many times for each turn around their place, and drift sideways. */
const flutter = { up: 2.3, along: 0.8 };
/** They are gone once the floodlights shine this much. */
const butterflyLight = 0.5;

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
