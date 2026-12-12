// The station as a platform in open space: the deck the court stands on, and what moves on the
// modules joined to it, which the artist's backdrop has: the lights of the landing pad, the cargo
// drone, the welder by the shuttle. Meters unless stated otherwise; the court is x 0..10, y 0..20.

import { groundFarY } from './venue.js';
import { palette } from './palette.js';

/** The deck, a little past the stands, as the backdrop has it: beyond its edges there is only space. */
export const stationDeck = {
  left: -7,
  right: 17,
  far: groundFarY,
  near: 24,
};

/**
 * The landing pad; along its near edge `chaseLit` of the `lights` are lit at a time, running
 * `chaseSpeed` lights a second.
 */
export const landingPad = {
  x: -12.2,
  y: 5,
  radius: 3.8,
  lights: 12,
  chaseLit: 3,
  chaseSpeed: 7,
  colors: { lightOn: palette.orange[5] },
};

/** The shuttle on the landing pad, as the backdrop has it: its half width, m. */
export const shuttle = { radiusY: 1 };

/**
 * A drone that carries crates from the hatch `from` on the ledge to the hatch `to` on the pad and
 * flies back empty, once in `period` s. A new crate comes up on the hatch's lift, a delivered one
 * goes down. It is drawn over the lit scene: its colors are those of the dusk already.
 */
export const cargoDrone = {
  from: { x: -8.2, y: 13.8 },
  to: { x: -9.9, y: 7 },
  period: 18,
  height: 1.4,
  /** The part of each way spent going up, and as much going down. */
  liftShare: 0.22,
  hover: { height: 0.08, speed: 3 },
  crate: { size: 0.8, height: 0.65 },
  body: { width: 1, length: 0.7, height: 0.28 },
  arm: 0.75,
  colors: {
    /** The crate's top, and its sides in the shade. */
    crate: { top: palette.gray[5], front: palette.gray[4], side: palette.gray[4] },
    body: palette.orange[3],
    front: palette.brown[1],
    arm: palette.gray[4],
    thruster: palette.blue[5],
    lamp: palette.red[4],
  },
  blinkFps: 2.5,
};

/** Red lights on the antennas blink: on for `onShare` of every `period` s, each a bit later. */
export const stationBeacons = { period: 2.4, onShare: 0.45, stagger: 0.8 };

/**
 * Sparks of welding by the shuttle: a burst every `period` s lasting `time` s, `count` sparks
 * thrown from the spot, falling under `gravity` pixels/s²; the arc flickers `flicker` times a second.
 */
export const welding = {
  along: -1.2,
  height: 0.7,
  period: 4.5,
  time: 1.6,
  count: 14,
  life: 0.5,
  speed: 34,
  gravity: 90,
  streak: 0.04,
  flicker: 14,
  colors: [palette.gray[9], palette.green[5], palette.orange[4]],
  arc: palette.gray[9],
};
