// The space station: the court stands on a platform in open space, a ringed planet beyond; modules
// are joined to its sides. Lamp pylons stand where the club has its masts, a dish antenna where it
// has its tree, cargo crates in the corners. What stands still is the artist's assets/spaceStation/spaceStation.ase;
// what moves and blinks is drawn here.
import stationUrl from '../../../assets/spaceStation/spaceStation.ase?url';
import { colors, screenWidth } from '../../config/render.js';
import { stationColors, stationLight } from '../../config/station.js';
import { stationBeacons, stationDeck } from '../../config/stationModules.js';
import { aseLayers } from '../../gfx/pictures.js';
import { drawCross } from '../../gfx/primitives.js';
import { projectToScreen } from '../../gfx/projection.js';
import type { Point } from '../../utils/geometry.js';
import { isBeaconOn } from '../../utils/math.js';
import { cornerShift } from '../court/background.js';
import { drawWeldingSparks } from './weldingSparks.js';
import { drawModuleLamps } from './stationModules.js';
import { stationSkyImage } from './stationSky.js';
import { drawPicture, type Theme } from './theme.js';

const layer = aseLayers(stationUrl);
const backdrop = layer('backdrop');
const besideCourt = layer('besideCourt');
/** The crates in the bottom corners, each moved with its corner of the frame. */
const foregroundLeft = layer('foregroundLeft');
const foregroundRight = layer('foregroundRight');
/** The glow of the deck's lamps and windows, the shuttle's windows, the lit dome. */
const lights = layer('lights');

/** The beacons on the antenna masts on the far edge of the deck, as the backdrop has them, pixels. */
const antennas = [
  { x: 96, top: 24 },
  { x: 318, top: 34 },
  { x: 512, top: 20 },
];

/**
 * The crates' lowest pixel in the foreground pictures: they go down with the corners only as far as
 * the deck's edge, as around it there is nothing to stand on.
 */
const lowestCrate = 372;

export const stationTheme: Theme = {
  lightCycle: stationLight,
  stands: {
    main: stationColors.standMain,
    light: stationColors.standLight,
    dark: stationColors.standDark,
    shadow: stationColors.standShadow,
    end: stationColors.standEnd,
  },
  walls: { frame: colors.wallFrame, light: colors.wallFrameLight },
  drawBackdrop: () => {
    drawPicture(backdrop);
  },
  drawBesideCourt: () => {
    drawPicture(besideCourt);
  },
  drawForeground: () => {
    drawPicture(foregroundLeft, crateShift(0));
    drawPicture(foregroundRight, crateShift(screenWidth));
  },
  drawAboveLight: (elapsed) => {
    drawPicture(lights);
    drawModuleLamps(elapsed);
    drawWeldingSparks(elapsed);
    drawBeacons(elapsed);
  },
  skyImage: stationSkyImage,
};

/** The corner's shift, down only as far as the deck's edge. */
function crateShift(x: number): Point {
  const [shiftX, shiftY] = cornerShift(x);
  const [, deckBottom] = projectToScreen(0, stationDeck.near, 0);
  return [shiftX, Math.min(shiftY, Math.floor(deckBottom) - lowestCrate)];
}

/** The lights on the antennas, shining while they are on. */
function drawBeacons(elapsed: number): void {
  const { period, onShare, stagger } = stationBeacons;
  antennas.forEach((antenna, index) => {
    if (isBeaconOn(elapsed + index * stagger, period, onShare)) {
      drawCross(antenna.x, antenna.top - 1, stationColors.beacon);
    }
  });
}
