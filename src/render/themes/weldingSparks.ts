// The sparks of a welder at work on the shuttle.
import { landingPad, shuttle, welding } from '../../config/stationModules.js';
import { drawingContext } from '../../gfx/canvas.js';
import { drawLine, drawRectangle } from '../../gfx/primitives.js';
import { projectToScreen } from '../../gfx/projection.js';
import { fullTurn, itemAt, linearInterpolation, modulo } from '../../utils/math.js';
import { hashRandom, integerHashRandom } from '../../utils/random.js';

export function drawWeldingSparks(elapsed: number): void {
  const phase = modulo(elapsed, welding.period);
  if (phase >= welding.time) {
    return;
  }
  const [x, y] = projectToScreen(
    landingPad.x + welding.along,
    landingPad.y + shuttle.radiusY,
    welding.height,
  );
  if (hashRandom(Math.floor(elapsed * welding.flicker), 0) < 1 / 2) {
    drawRectangle(x - 1, y - 1, 2, 2, welding.arc);
  }
  const { count, life, speed, gravity, streak, colors } = welding;
  for (let spark = 0; spark < count; spark++) {
    const turns = phase / life + spark / count;
    const age = modulo(turns, 1) * life;
    const throwIndex = Math.floor(elapsed / life) * count + spark;
    const angle = integerHashRandom(throwIndex, 0) * fullTurn;
    const push = linearInterpolation(speed / 2, speed, integerHashRandom(throwIndex, 1));
    const at = (time: number): [number, number] => [
      Math.round(x + Math.cos(angle) * push * time),
      Math.round(y + Math.sin(angle) * push * time + (gravity * time * time) / 2),
    ];
    drawingContext.globalAlpha = 1 - age / life;
    drawLine(at(Math.max(0, age - streak)), at(age), itemAt(colors, age / life));
  }
  drawingContext.globalAlpha = 1;
}
