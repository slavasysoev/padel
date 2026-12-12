// A spectator struck by the ball flown into the stands: drawn live over the baked crowd,
// crouched and yelling until the pain wears off.
import { centerX } from '../../config/court.js';
import { struckSpectator } from '../../config/venue.js';
import { drawingContext, drawInto } from '../../gfx/canvas.js';
import { imageInLight } from '../../gfx/shade.js';
import { characterHeight, spriteGrid } from '../../gfx/character/types.js';
import { projectToScreen } from '../../gfx/projection.js';
import { displayState } from '../../game/state.js';
import { ImpactKind, type Impact } from '../../game/types.js';
import { visitorsOf } from './crowdArrival.js';
import { trembleOffset } from '../court/glass.js';
import { drawShoutBubble } from '../players/playerOverlay.js';
import { spectatorScale, struckSpectatorImage, type Spectator } from './spectators.js';
import { placedCrowd } from './stands.js';

/** What a spectator struck by the ball yells. */
const struckShout = 'AY!';
/** The spectator struck by the ball, as they look in pain, and the time left of it, s. */
let struck: { spectator: Spectator; image: HTMLCanvasElement; remaining: number } | null = null;

/** For when the crowd leaves. */
export function clearStruckSpectator(): void {
  struck = null;
}

/** The ball flown into the stands strikes a spectator there; their pain wears off by `step` s. */
export function updateStruckSpectator(step: number): void {
  for (const impact of displayState.impacts) {
    if (impact.kind === ImpactKind.Stands) {
      const spectator = nearestSpectator(impact);
      if (spectator) {
        struck = {
          spectator,
          image: struckSpectatorImage(spectator),
          remaining: struckSpectator.time,
        };
      }
    }
  }
  if (struck) {
    struck.remaining -= step;
    if (struck.remaining <= 0) {
      struck = null;
    }
  }
}

/**
 * The seated spectator on the impact's side whose chest is nearest to it on the screen; null —
 * none has come in yet. The ball stops at the first row at any height, so only the picture tells
 * which spectator it hit.
 */
function nearestSpectator(impact: Impact): Spectator | null {
  const facing = impact.x < centerX ? 1 : -1;
  const [impactX, impactY] = projectToScreen(impact.x, impact.y, impact.z);
  const distance = (spectator: Spectator): number => {
    const [x, y] = projectToScreen(
      spectator.standX,
      spectator.y,
      spectator.z + struckSpectator.chestHeight,
    );
    return Math.hypot(x - impactX, y - impactY);
  };
  let nearest: Spectator | null = null;
  for (const { spectator, walk } of visitorsOf(placedCrowd().flat(2))) {
    const isThere = !walk && spectator.facing === facing;
    if (isThere && (!nearest || distance(spectator) < distance(nearest))) {
      nearest = spectator;
    }
  }
  return nearest;
}

/**
 * The struck spectator, shaking, over the baked stands: on their feet where they stand, hiding
 * themselves as baked.
 */
export function drawStruckSpectator(): void {
  if (!struck) {
    return;
  }
  const { spectator, image } = struck;
  const [shiftX, shiftY] = trembleOffset(struckSpectator.shake, struckSpectator.shakeFrequency);
  const [x, y] = projectToScreen(spectator.standX, spectator.y, spectator.z);
  drawingContext.drawImage(
    imageInLight(image),
    Math.round(x) - spriteGrid.originX + shiftX,
    Math.round(y) - spriteGrid.originY + shiftY,
  );
}

/** The struck spectator's yell, over everything. */
export function drawStruckShout(): void {
  if (!struck) {
    return;
  }
  const { spectator } = struck;
  const [x, y] = projectToScreen(spectator.standX, spectator.y, spectator.z);
  const height = characterHeight * spectatorScale(spectator);
  // The yell is the interface: the light does not dim it.
  drawInto(
    drawingContext,
    () => {
      drawShoutBubble(struckShout, Math.round(x), Math.round(y - height));
    },
    0,
  );
}
