// The crowd coming in: each spectator, once their sprites are drawn, walks from the gap at the
// net along their row to their seat.
import { netY } from '../../config/court.js';
import { crowdArrival, stands } from '../../config/venue.js';
import { headingSteps } from '../../gfx/character/types.js';
import { sheetOf, type PackedSheet, type SpriteSheet } from '../../gfx/spriteSheet.js';
import type { Spectator } from './spectators.js';

/** A spectator's sheet and when they set off, s since the crowd was summoned; −Infinity — long ago. */
type Ticket = { sheet: SpriteSheet; startTime: number };

const tickets = new Map<number, Ticket>();
let elapsed = 0;
let expected = 0;
/** When the last of those who have their sprites sits down, s. */
let lastSeatedTime = 0;

/**
 * Has the spectators' sprites drawn in a worker: `onSheet` gets each one's as soon as they are
 * ready, `onDone` is called after the last.
 */
export function paintCrowd(
  spectators: Spectator[],
  onSheet: (spectator: Spectator, sheet: SpriteSheet) => void,
  onDone: () => void,
): void {
  // In a random order, so that no stand fills up before the others.
  const queue = spectators
    .map((spectator) => ({ spectator, turn: Math.random() }))
    .sort((first, second) => first.turn - second.turn)
    .map(({ spectator }) => spectator);
  const painter = new Worker(new URL('./crowdWorker.js', import.meta.url), { type: 'module' });
  painter.onerror = (event) => {
    throw new Error(`the crowd worker failed: ${event.message}`);
  };
  let painted = 0;
  painter.onmessage = (event: MessageEvent<PackedSheet>) => {
    // The sheets come in the order of the queue.
    onSheet(queue[painted], sheetOf(event.data));
    painted++;
    if (painted === queue.length) {
      painter.terminate();
      onDone();
    }
  };
  painter.postMessage(queue);
}

/** The crowd comes to the empty stands, each when their sprites are ready; `onPainted` — all are. */
export function summonCrowd(spectators: Spectator[], onPainted: () => void): void {
  expected = spectators.length;
  paintCrowd(
    spectators,
    ({ index, y }, sheet) => {
      const startTime = Math.max(elapsed, Math.random() * crowdArrival.spread);
      tickets.set(index, { sheet, startTime });
      lastSeatedTime = Math.max(lastSeatedTime, startTime + walkTimeTo(y));
    },
    onPainted,
  );
}

/** Another crowd is in the stands, all at their seats; `sheets` are by the spectator's index. */
export function seatCrowd(sheets: ReadonlyMap<number, SpriteSheet>): void {
  tickets.clear();
  for (const [index, sheet] of sheets) {
    tickets.set(index, { sheet, startTime: -Infinity });
  }
  expected = sheets.size;
  lastSeatedTime = -Infinity;
}

export function updateCrowdArrival(step: number): void {
  elapsed += step;
}

export function isCrowdSeated(): boolean {
  return tickets.size === expected && elapsed >= lastSeatedTime;
}

/** Changes whenever the stands must be redrawn for those coming in. */
export function arrivalFrame(): number | null {
  return isCrowdSeated() ? null : Math.floor(elapsed * crowdArrival.fps);
}

/** The end of the spectator's segment at the net, m along the court: where they come in. */
function entranceOf(seatY: number): number {
  const segment = stands.segments.find(({ fromY, toY }) => seatY >= fromY && seatY <= toY);
  if (!segment) {
    throw new Error(`no stand segment at ${seatY}`);
  }
  return seatY < netY ? segment.toY : segment.fromY;
}

function walkTimeTo(seatY: number): number {
  return Math.abs(seatY - entranceOf(seatY)) / crowdArrival.speed;
}

/** A step of the way in: where along the court, which way and in which stride frame. */
export type Walk = { y: number; heading: number; strideIndex: number };

/** Frames of a walker's stride cycle that are drawn. */
export const walkFrames = 4;

/** The walk to the seat at `seatY`, `time` s after setting off; null — arrived. */
export function walkAt(seatY: number, time: number): Walk | null {
  if (time >= walkTimeTo(seatY)) {
    return null;
  }
  const entrance = entranceOf(seatY);
  const way = Math.sign(seatY - entrance);
  return {
    y: entrance + way * time * crowdArrival.speed,
    // Heading 0 is toward the far end, half a turn — toward the camera.
    heading: way < 0 ? 0 : headingSteps / 2,
    strideIndex: Math.floor(time * crowdArrival.fps) % walkFrames,
  };
}

/** A spectator who has come in: still walking, or at their seat (`walk` is null). */
export type Visitor = { spectator: Spectator; sheet: SpriteSheet; walk: Walk | null };

/** Those of the spectators who have come in, in drawing order: far ones first. */
export function visitorsOf(spectators: Spectator[]): Visitor[] {
  const visitors: Visitor[] = [];
  for (const spectator of spectators) {
    const ticket = tickets.get(spectator.index);
    if (ticket && elapsed >= ticket.startTime) {
      const walk = walkAt(spectator.y, elapsed - ticket.startTime);
      visitors.push({ spectator, sheet: ticket.sheet, walk });
    }
  }
  const yOf = ({ spectator, walk }: Visitor): number => walk?.y ?? spectator.y;
  // At the same depth the back (higher) rows first.
  return visitors.sort(
    (first, second) => yOf(first) - yOf(second) || second.spectator.row - first.spectator.row,
  );
}
