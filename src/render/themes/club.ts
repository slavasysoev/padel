// The outdoor club: hills, trees and a lawn around a paved court, floodlight masts, a big tree and
// flowering bushes; the day turns to night over the match. What stands still is the artist's
// assets/club.ase; what moves and what is lit at night is drawn here.
import clubUrl from '../../../assets/club.ase?url';
import { colors, dayCycle, screenWidth } from '../../config/render.js';
import { drawingContext } from '../../gfx/canvas.js';
import { aseLayers } from '../../gfx/pictures.js';
import { cornerShift } from '../court/background.js';
import { light } from '../court/lighting.js';
import { drawClubAir } from './clubAir.js';
import { drawGroundsMotion } from './clubGrounds.js';
import { clubSkyImage } from './clubSky.js';
import { drawPicture, type Theme } from './theme.js';

const layer = aseLayers(clubUrl);
const backdrop = layer('backdrop');
const besideCourt = layer('besideCourt');
/** The bushes in the bottom corners, each moved with its corner of the frame. */
const foregroundLeft = layer('foregroundLeft');
const foregroundRight = layer('foregroundRight');
/** The windows of the clubhouse and the lamps, lit, with their glow: as bright as the floodlights. */
const lamps = layer('lamps');

export const clubTheme: Theme = {
  lightCycle: dayCycle,
  stands: {
    main: colors.wood,
    light: colors.woodLight,
    dark: colors.woodDark,
    shadow: colors.woodShadow,
    end: colors.woodEnd,
  },
  walls: { frame: colors.wallFrame, light: colors.wallFrameLight },
  drawBackdrop: () => {
    drawPicture(backdrop);
  },
  drawBesideCourt: () => {
    drawPicture(besideCourt);
  },
  drawForeground: () => {
    drawPicture(foregroundLeft, cornerShift(0));
    drawPicture(foregroundRight, cornerShift(screenWidth));
  },
  drawMotion: drawGroundsMotion,
  drawAboveLight: (elapsed) => {
    drawingContext.globalAlpha = light.floodlights;
    drawPicture(lamps);
    drawingContext.globalAlpha = 1;
    drawClubAir(elapsed);
  },
  skyImage: clubSkyImage,
};
