// What floats in the club's air by day: pollen over the lawn either side of the court, and leaves
// falling from the big tree. Both follow from the time alone; the court stays clear of them.
import { fallingLeaves, pollen } from '../../config/club.js';
import { frame } from '../../gfx/frame.js';
import { drawRectangle } from '../../gfx/primitives.js';
import { drawingContext } from '../../gfx/canvas.js';
import { fullTurn, linearInterpolation, modulo } from '../../utils/math.js';
import { hashPick, integerHashRandom } from '../../utils/random.js';
import { light } from '../court/lighting.js';

/** Independent draws for the same mote or leaf. */
const salts = { x: 0, y: 1, speed: 2, phase: 3, color: 4 };

export function drawClubAir(elapsed: number): void {
  const daylight = 1 - light.floodlights;
  if (daylight <= 0) {
    return;
  }
  drawPollen(elapsed, daylight);
  drawFallingLeaves(elapsed, daylight);
  drawingContext.globalAlpha = 1;
}

function drawPollen(elapsed: number, daylight: number): void {
  const { count, reach, top, bottom, drift, rise, sway, swaySpeed, alpha, color } = pollen;
  for (let mote = 0; mote < count; mote++) {
    const randomFor = (salt: number): number => integerHashRandom(mote, salt);
    const phase = randomFor(salts.phase) * fullTurn;
    const speed = linearInterpolation(drift.min, drift.max, randomFor(salts.speed));
    const across = modulo(randomFor(salts.x) * reach + elapsed * speed, reach);
    const left = mote % 2 === 0 ? frame.left : frame.right - reach;
    const y = top + modulo(randomFor(salts.y) * (bottom - top) - elapsed * rise, bottom - top);
    const wave = Math.sin(elapsed * swaySpeed + phase);
    // Faint at the ends of its band, so that it doesn't pop in and out.
    const edge = Math.sin((across / reach) * Math.PI);
    drawingContext.globalAlpha = alpha * daylight * edge * ((1 + wave) / 2);
    drawRectangle(Math.round(left + across), Math.round(y + wave * sway), 1, 1, color);
  }
}

function drawFallingLeaves(elapsed: number, daylight: number): void {
  const { count, time, fromX, toX, fromY, toY, drift, swing, swingSpeed, fade, size, colors } =
    fallingLeaves;
  for (let leaf = 0; leaf < count; leaf++) {
    const turns = elapsed / time + leaf / count;
    const share = modulo(turns, 1);
    // Each fall starts from a place of its own.
    const fall = leaf + Math.floor(turns) * count;
    const start = linearInterpolation(fromX, toX, integerHashRandom(fall, salts.x));
    const wave = Math.sin(elapsed * swingSpeed + leaf);
    const x = Math.round(start + share * drift + wave * swing);
    const y = Math.round(linearInterpolation(fromY, toY, share));
    drawingContext.globalAlpha = daylight * Math.min(1, (1 - share) / fade);
    // Flat when it swings out, on its edge when it passes the middle.
    const isFlat = Math.abs(wave) > 1 / 2;
    const [width, height] = isFlat ? [size.long, size.short] : [size.short, size.long];
    drawRectangle(x, y, width, height, hashPick(colors, fall, salts.color));
  }
}
