// How the ball is drawn beyond its sprite: it squashes for a moment as it strikes something, and
// the glint on a spinning ball circles it, the faster the more spin; the way it circles follows
// the spin's sign. Pure functions of the state, so they are tested without a screen.
import { ballLook } from '../../config/render.js';
import { ballSprites } from '../../gfx/sprites.js';
import { GameEventKind, type Ball, type GameEvent } from '../../game/types.js';
import { modulo } from '../../utils/math.js';

export const SquashAxis = {
  Vertical: 'vertical',
  Horizontal: 'horizontal',
} as const;
export type SquashAxis = (typeof SquashAxis)[keyof typeof SquashAxis];

type Squash = { axis: SquashAxis; startTime: number };
let squash: Squash | null = null;

/** The floor squeezes the ball from below, a racket or a wall from the side. */
export function squashAxisOf(kind: GameEventKind): SquashAxis | null {
  if (kind === GameEventKind.Floor) {
    return SquashAxis.Vertical;
  }
  const isStrike =
    kind === GameEventKind.Hit ||
    kind === GameEventKind.Smash ||
    kind === GameEventKind.PowerShot ||
    kind === GameEventKind.AbilityShot ||
    kind === GameEventKind.Wall;
  return isStrike ? SquashAxis.Horizontal : null;
}

/** The ball struck something this frame: it squashes from now on. */
export function updateBallSquash(events: readonly GameEvent[], time: number): void {
  for (const event of events) {
    const axis = squashAxisOf(event.kind);
    if (axis) {
      squash = { axis, startTime: time };
    }
  }
}

/** The sprite without its middle row (or column) and with the other one doubled: flatter, wider. */
export function squashedSprite(rows: readonly string[], axis: SquashAxis): string[] {
  const middleColumn = Math.floor(rows[0].length / 2);
  const middleRow = Math.floor(rows.length / 2);
  if (axis === SquashAxis.Vertical) {
    return rows
      .filter((_, index) => index !== middleRow)
      .map((row) => row.slice(0, middleColumn) + row[middleColumn] + row.slice(middleColumn));
  }
  const widened = rows.flatMap((row, index) => (index === middleRow ? [row, row] : [row]));
  return widened.map((row) => row.slice(0, middleColumn) + row.slice(middleColumn + 1));
}

const { glintCells } = ballLook;
const glintKey = 'w';
const bodyKey = 'y';

/** The near ball with its glint moved to the cell at `step`. */
function glintAt(rows: readonly string[], step: number): string[] {
  const { row, column } = glintCells[step];
  return rows.map((text, index) => {
    const cleared = text.replace(glintKey, bodyKey);
    if (index !== row) {
      return cleared;
    }
    return cleared.slice(0, column) + glintKey + cleared.slice(column + 1);
  });
}

/** The near ball with its glint at each cell: made the first time the ball spins. */
let spunSprites: string[][] | null = null;

/** Which way the glint circles the ball: with the spin's sign, turned about when it flies left. */
export function glintStep(ball: Ball, time: number): number | null {
  if (Math.abs(ball.spin) < ballLook.minSpin) {
    return null;
  }
  const direction = Math.sign(ball.spin) * (ball.velocityX < 0 ? -1 : 1);
  const turns = Math.floor(time * ballLook.glintRate * Math.abs(ball.spin)) * direction;
  return modulo(turns, glintCells.length);
}

const squashedSprites = new Map<string, readonly string[]>();

/** The rows to draw for the ball: its near or far sprite, spinning, squashed; only the real ball does. */
export function ballRows(
  drawn: Ball,
  isNear: boolean,
  time: number,
  isMain: boolean,
): readonly string[] {
  let rows: readonly string[] = isNear ? ballSprites().big : ballSprites().small;
  if (!isMain) {
    return rows;
  }
  const step = isNear ? glintStep(drawn, time) : null;
  if (step !== null) {
    spunSprites ??= glintCells.map((_, cell) => glintAt(ballSprites().big, cell));
    rows = spunSprites[step];
  }
  if (squash && time - squash.startTime < ballLook.squashTime) {
    const key = squash.axis + rows.join('');
    let squashed = squashedSprites.get(key);
    if (!squashed) {
      squashed = squashedSprite(rows, squash.axis);
      squashedSprites.set(key, squashed);
    }
    return squashed;
  }
  return rows;
}
