// A theme is the venue of the match: what surrounds the court, the sky above it and its light.
// The court itself, its walls and the stands are the same everywhere but for their colors.
import type { LightCycle } from '../../config/render.js';
import type { StandPalette } from '../crowd/stands.js';

/** The metal of the court's walls: the posts, rails and mesh, and the lit edge of the top rail. */
export type WallPalette = { frame: string; light: string };

export type Theme = {
  /** The light over the venue's cycle: the club turns from day to night, the station keeps it. */
  lightCycle: LightCycle;
  stands: StandPalette;
  walls: WallPalette;
  /** The court's turf and glass are textured and its walls cast shadows. */
  isDetailed: boolean;
  /** Baked once behind the court: the landscape and the ground around the court. */
  drawBackdrop: () => void;
  /** Baked once over the court's walls: tall things standing beside the court. */
  drawBesideCourt: () => void;
  /** Baked once in front of everything, in the bottom corners. */
  drawForeground: () => void;
  /** What moves at the venue `elapsed` s into the match, drawn live over the baked world. */
  drawMotion?: (elapsed: number) => void;
  /** What the light does not dim — lamps, sparks, motes — `elapsed` s into the match. */
  drawAboveLight?: (elapsed: number) => void;
  /** The sky behind the world `elapsed` s into the match; panX is the camera's pan, pixels. */
  skyImage: (elapsed: number, panX: number) => HTMLCanvasElement;
};
