// The station as a platform in open space: the deck the court stands on, and the modules joined to
// it: a landing pad with a shuttle and a cargo ledge on the left, a garden under a dome on the
// right, solar wings beyond them. Meters unless stated otherwise; the court is x 0..10, y 0..20.

import { groundFarY } from './venue.js';

/** The deck, a little past the stands, of square plates: beyond its edges there is only space. */
export const stationDeck = {
  left: -7,
  right: 17,
  far: groundFarY,
  near: 24,
  plate: 2,
  railHeight: 0.5,
  /** Its side under the near edge: beams every `beamStep` m, between them windows. */
  thickness: 2.6,
  beamStep: 2,
  window: { step: 0.5, width: 0.22, bottom: -1, top: -0.65, litChance: 0.55 },
  /** Lights along its edges. */
  lightStep: 4,
  colors: { front: '#252b39', frontLow: '#171b26', beam: '#3c4558', edge: '#76819a' },
};

/** The cargo ledge on the deck's left edge, with the crates that stay on it. */
export const cargoLedge = {
  left: -11.2,
  far: 11,
  near: 15.4,
  thickness: 0.8,
  crates: [
    { x: -10.5, y: 11.8, size: 1.1 },
    { x: -9.1, y: 11.7, size: 0.8 },
    { x: -10.5, y: 13.2, size: 0.9 },
  ],
};

/** Round modules hang in space on a hull narrowing to `keelRadius` of their radius. */
export const moduleHull = {
  rim: 0.6,
  depth: 2.6,
  keelRadius: 0.35,
  /** From the keel up to the rim. */
  colors: ['#0f121b', '#151a26', '#1e2432', '#2a3142', '#394256'],
  edge: '#76819a',
  lights: 9,
};

/**
 * The landing pad; along its near edge `chaseLit` of the `lights` are lit at a time, running
 * `chaseSpeed` lights a second. A bridge leads from it to the deck.
 */
export const landingPad = {
  x: -12.2,
  y: 5,
  radius: 3.8,
  /** The ring painted on it: shares of the radius. */
  ring: { outer: 0.93, inner: 0.86 },
  lights: 12,
  chaseLit: 3,
  chaseSpeed: 7,
  bridge: { halfWidth: 0.7, thickness: 0.4 },
  colors: {
    surface: '#3a4150',
    paint: '#a8843c',
    lightOff: '#4a4434',
    lightOn: '#ffc860',
  },
};

/**
 * A shuttle lying along the x axis. `profile` is its body from the tail (0) to the nose (1): the
 * share of the full radius there.
 */
export const shuttle = {
  length: 5.7,
  radiusY: 1,
  radiusZ: 0.82,
  centerZ: 1.3,
  noseDrop: 0.3,
  profile: [
    { at: 0, radius: 0.66 },
    { at: 0.1, radius: 0.92 },
    { at: 0.25, radius: 1 },
    { at: 0.6, radius: 1 },
    { at: 0.8, radius: 0.76 },
    { at: 0.93, radius: 0.42 },
    { at: 1, radius: 0.12 },
  ],
  wing: { z: 0.85, from: 0.04, to: 0.62, tipFrom: -0.02, tipTo: 0.16, reach: 2.5, winglet: 0.7 },
  fin: { from: 0.02, to: 0.32, tipFrom: -0.06, tipTo: 0.06, top: 3.5 },
  nozzle: { length: 0.4, radius: 0.36 },
  legs: [{ at: 0.16 }, { at: 0.5 }, { at: 0.84 }],
  /** Portholes between these shares of the length. */
  portholes: { from: 0.3, to: 0.74, step: 0.075, size: 0.028 },
  cockpit: { from: 0.79, to: 0.92 },
  colors: {
    stripe: '#d8763a',
    highlight: '#dfe5f0',
    light: '#b8c1d2',
    main: '#939db2',
    shade: '#69738a',
    belly: '#30364a',
    wing: '#8791a6',
    wingEdge: '#4a5368',
    glass: '#1c3850',
    glassLit: '#8adcff',
    porthole: '#40506a',
    portholeLit: '#ffd890',
    nozzle: '#262b38',
  },
};

/** The garden under a glass dome on its own module; a tube leads to it from the deck. */
export const gardenDome = {
  x: 22.3,
  y: 4.6,
  radius: 3.2,
  moduleRadius: 3.9,
  /** The height, a share of the radius; the ring at the foot, m. */
  heightShare: 0.82,
  base: 0.35,
  ribs: 12,
  /** Rings of the frame: their height, as angles above the floor, radians. */
  rings: [{ angle: 0.5 }, { angle: 1 }],
  tube: { radius: 0.8, ribStep: 0.6 },
  /** Trees in a garden: where they stand, shares of the dome's radius; sizes in shares of it too. */
  trees: [
    { x: -0.3, y: -0.4, height: 0.4, crown: 0.22 },
    { x: 0.4, y: -0.3, height: 0.34, crown: 0.2 },
    { x: 0.05, y: -0.05, height: 0.46, crown: 0.24 },
    { x: -0.55, y: 0.1, height: 0.2, crown: 0.17 },
    { x: 0.58, y: 0.15, height: 0.2, crown: 0.16 },
    { x: -0.2, y: 0.45, height: 0.12, crown: 0.14 },
    { x: 0.28, y: 0.5, height: 0.1, crown: 0.13 },
  ],
  colors: {
    base: '#4a5366',
    baseEdge: '#76819a',
    frame: '#6c7890',
    /** The light inside from the top of the dome to its foot. */
    air: ['#2a3440', '#46443e', '#6c5a40', '#947448'],
    foliage: ['#1a3228', '#2c5434', '#4a783e', '#809c50'],
    trunk: '#4c3426',
    /** The tube from its shaded side to the lit one. */
    tube: ['#262c3a', '#343c4e', '#465066', '#5e6a82'],
  },
  glow: { color: '#ffb860', alpha: 0.2, levels: 4, reach: 1.45 },
};

/** Solar wings: panels on both sides of a boom going outward from each round module. */
export const solarWings = {
  booms: [
    { fromX: -15.8, direction: -1 },
    { fromX: 26, direction: 1 },
  ],
  y: 5,
  z: -0.6,
  firstGap: 1.4,
  panels: 4,
  width: 4,
  step: 4.3,
  /** The panels reach from `inner` to `outer` m from the boom. */
  inner: 0.4,
  outer: 4.4,
  cellsAcross: 5,
  cellsDown: 5,
  colors: { cell: '#1e3660', glint: '#2c4a7c', line: '#4c6690', frame: '#8490a8', boom: '#5c667c' },
};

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
  hatch: 0.62,
  crate: { size: 0.8, height: 0.65 },
  body: { width: 1, length: 0.7, height: 0.28 },
  arm: 0.75,
  crateShade: { color: '#12151e', front: 0.25, side: 0.45 },
  colors: {
    hatch: '#0c0f16',
    crate: '#6c6444',
    body: '#b88840',
    front: '#6c5434',
    arm: '#4a5368',
    thruster: '#7ad8ff',
    lamp: '#ff5a40',
  },
  blinkFps: 2.5,
};

/** Red lights on the antennas blink: on for `onShare` of every `period` s, each a bit later. */
export const stationBeacons = { period: 2.4, onShare: 0.45, stagger: 0.8 };

/**
 * Metal: each plate a shade of its own, a share of them lighter, brushed in streaks `brush`
 * pixels long, with a sheen slanting across it. The planet beyond the far right warms the deck:
 * fully past `warmX.to` m at the far edge, fading `warmDepth` m toward the viewer.
 */
export const metal = {
  shade: 0.5,
  lighterShare: 0.3,
  lighter: 0.9,
  brush: 5,
  grain: 0.8,
  sheen: 1.1,
  warm: '#a8643c',
  warmShare: 0.3,
  warmX: { from: -4, to: 14 },
  warmDepth: 14,
};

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
  colors: ['#ffffff', '#ffe890', '#ff9a30'],
  arc: '#bfeaff',
};
