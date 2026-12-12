// Small pixel sprites, drawn by the artist in assets/, read back into rows of palette keys for the
// code that reshapes them; '.' is a transparent pixel. Read the first time they are asked for: once
// the pictures have loaded.
import ballUrl from '../../assets/ball.ase?url';
import markerUrl from '../../assets/marker.ase?url';
import { colors } from '../config/render.js';
import { aseLayers, drawnPartOf, rowsOf } from './pictures.js';

/** The ball's keys: o — outline, y — ball, s — shade, w — glint. */
export const ballPalette = {
  o: colors.outline,
  y: colors.ball,
  s: colors.ballShade,
  w: colors.ballGlint,
};

const ballLayer = aseLayers(ballUrl);
const ballBig = ballLayer('ballBig');
const ballSmall = ballLayer('ballSmall');
const marker = aseLayers(markerUrl)('marker');

let balls: { big: readonly string[]; small: readonly string[] } | null = null;
let markerRows: readonly string[] | null = null;

/** Ball: near and far sizes, in the ball's keys. */
export function ballSprites(): { big: readonly string[]; small: readonly string[] } {
  if (!balls) {
    const keys = Object.fromEntries(
      Object.entries(ballPalette).map(([key, color]) => [color, key]),
    );
    balls = {
      big: rowsOf(drawnPartOf(ballBig).image, keys),
      small: rowsOf(drawnPartOf(ballSmall).image, keys),
    };
  }
  return balls;
}

/** Arrow above the human player. */
export function markerSprite(): readonly string[] {
  markerRows ??= rowsOf(drawnPartOf(marker).image);
  return markerRows;
}
