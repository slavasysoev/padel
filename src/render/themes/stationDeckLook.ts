// The station's finer looks: brushed metal plates warmed by the planet's light, the glow around the
// deck's lights and windows, and the sparks of a welder at work on the shuttle.
import { landingPad, metal, shuttle, welding } from '../../config/stationModules.js';
import { drawingContext } from '../../gfx/canvas.js';
import { paintFloor } from '../../gfx/paint.js';
import { drawLine, drawRectangle } from '../../gfx/primitives.js';
import { projectToScreen } from '../../gfx/projection.js';
import { mixChannels } from '../../utils/color.js';
import { clamp, fullTurn, itemAt, linearInterpolation, modulo } from '../../utils/math.js';
import { hashRandom, integerHashRandom } from '../../utils/random.js';
import { rampOf, toneAt } from '../materials.js';

export function paintMetal(
  area: { left: number; far: number; right: number; near: number },
  color: string,
  plate: number,
): void {
  const ramp = rampOf(color);
  const { left, far, right, near } = area;
  paintFloor(left, far, right, near, (point, x, y) => {
    const column = Math.floor(point.x / plate);
    const row = Math.floor(point.y / plate);
    const plateRandom = hashRandom(column, row);
    const lighter = plateRandom < metal.lighterShare ? metal.lighter : 0;
    const shade = (hashRandom(row, column) - 1 / 2) * metal.shade + lighter;
    const grain =
      (hashRandom(Math.floor((x + y * metal.brush) / metal.brush), y) - 1 / 2) * metal.grain;
    const across = point.x / plate - column + (point.y / plate - row);
    const sheen = Math.max(0, 1 - Math.abs(across - 2 * plateRandom) * 2) * metal.sheen;
    const tone = toneAt(ramp, shade + grain + sheen, x, y);
    const { from, to } = metal.warmX;
    const sideways = clamp((point.x - from) / (to - from), 0, 1);
    const away = clamp(1 - (point.y - far) / metal.warmDepth, 0, 1);
    return mixChannels(tone, metal.warm, metal.warmShare * sideways * away);
  });
}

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
