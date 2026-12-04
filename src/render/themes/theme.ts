// A theme is the venue of the match: what surrounds the court, the sky above it and its light.
// The court itself, its walls and the stands are the same everywhere.
import type { LightCycle } from '../../config/render.js';
import type { StandPalette } from '../stands.js';

export type Theme = {
  /** The light over the venue's cycle: the club turns from day to night, the station keeps it. */
  lightCycle: LightCycle;
  stands: StandPalette;
  /** Baked once behind the court: the landscape and the ground around the court. */
  drawBackdrop: () => void;
  /** Baked once over the court's walls: tall things standing beside the court. */
  drawBesideCourt: () => void;
  /** Baked once in front of everything, in the bottom corners. */
  drawForeground: () => void;
  /** The sky behind the world `elapsed` s into the match; panX is the camera's pan, pixels. */
  skyImage: (elapsed: number, panX: number) => HTMLCanvasElement;
};
