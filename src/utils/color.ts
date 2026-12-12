import { clamp, linearInterpolation, modulo } from './math.js';

const hexRadix = 16;
const hexDigitsPerChannel = 2;
const byteBits = 8;
const byteMask = 0xff;

const hexColor = /^#[0-9a-f]{6}$/i;

/** '#rrggbb' → [red, green, blue], 0..255 each. */
export function channelsOf(color: string): number[] {
  if (!hexColor.test(color)) {
    throw new Error(`color ${color} is not #rrggbb`);
  }
  const value = parseInt(color.slice(1), hexRadix);
  return [2, 1, 0].map((byte) => (value >> (byte * byteBits)) & byteMask);
}

/** '#rrggbb' `fraction` of the way from one color to the other. */
export function mixColors(from: string, to: string, fraction: number): string {
  return hexOf(mixChannels(channelsOf(from), to, fraction));
}

/** '#rrggbb' seen through: 'rgba(…)' with `alpha` 0..1. */
export function withAlpha({ color, alpha }: { color: string; alpha: number }): string {
  return `rgba(${channelsOf(color).join(',')},${alpha})`;
}

/** [red, green, blue], 0..255 each → '#rrggbb'. */
function hexOf(channels: Channels): string {
  const hex = channels.map((channel) =>
    channel.toString(hexRadix).padStart(hexDigitsPerChannel, '0'),
  );
  return `#${hex.join('')}`;
}

/**
 * A GIMP palette (.gpl) whose colors are named after their ramp and step, `green0`, `green1`… →
 * each ramp's colors in the order of the steps, as '#rrggbb'.
 */
export function parseGimpPalette(source: string): Record<string, string[]> {
  const ramps: Record<string, string[]> = {};
  for (const line of source.split(/\r?\n/).slice(1)) {
    const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+([a-z]+)(\d+)\s*$/i.exec(line);
    if (match) {
      const [, red, green, blue, ramp, step] = match;
      (ramps[ramp] ??= [])[Number(step)] = hexOf([red, green, blue].map(Number));
    }
  }
  return ramps;
}

/** A color as its channels, 0..255 each. */
export type Channels = readonly number[];

/**
 * The ends of a ramp: the hue each leans to, degrees, how far, and how the saturation changes —
 * the shadows turn to blue-violet, the lights to warm yellow.
 */
const shadowEnd = { hue: 250, turn: 0.28, saturation: 0.15 };
const lightEnd = { hue: 52, turn: 0.2, saturation: -0.22 };
/** How much lightness a ramp spans. */
const lightnessSpan = 0.5;
const degreesPerTurn = 360;
/** The color wheel's six sectors of 60 degrees, and its twelve hours of 30. */
const sectors = 6;
const thirds = 3;
const quarters = 4;
const hours = 12;
const maxChannel = 255;

/**
 * `tones` colors from shadow to light around `color`, which is the middle one: not just darker and
 * lighter, but cooler in the shadows and warmer in the lights.
 */
export function colorRamp(color: string, tones: number): Channels[] {
  const [hue, saturation, lightness] = hslOf(channelsOf(color));
  return Array.from({ length: tones }, (_, index) => {
    // -1 at the darkest tone, 1 at the lightest.
    const side = (2 * index) / (tones - 1) - 1;
    const end = side < 0 ? shadowEnd : lightEnd;
    const share = Math.abs(side);
    const turned = hueToward(hue, end.hue, share * end.turn);
    const change = share * end.saturation;
    return rgbOf(
      turned,
      clamp(saturation * (1 + change), 0, 1),
      clamp(lightness + (side * lightnessSpan) / 2, 0, 1),
    );
  });
}

/** `share` of the way from one hue to the other, the short way round, degrees. */
function hueToward(from: number, to: number, share: number): number {
  const way = modulo(to - from + degreesPerTurn / 2, degreesPerTurn) - degreesPerTurn / 2;
  return modulo(from + way * share, degreesPerTurn);
}

/** Hue in degrees, saturation and lightness 0..1. */
export function hslOf(channels: Channels): [number, number, number] {
  const [red, green, blue] = channels.map((channel) => channel / maxChannel);
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const spread = max - min;
  if (spread === 0) {
    return [0, 0, lightness];
  }
  const saturation = spread / (1 - Math.abs(2 * lightness - 1));
  // Which third of the wheel the strongest channel is in, and how far it leans to the others.
  const third = sectors / thirds;
  let sector = (red - green) / spread + 2 * third;
  if (max === red) {
    sector = modulo((green - blue) / spread, sectors);
  } else if (max === green) {
    sector = (blue - red) / spread + third;
  }
  return [(sector * degreesPerTurn) / sectors, saturation, lightness];
}

function rgbOf(hue: number, saturation: number, lightness: number): Channels {
  const chroma = saturation * Math.min(lightness, 1 - lightness);
  const quarter = hours / quarters;
  // Red, green and blue are read from the wheel a third of a turn apart.
  return [0, 2 * (hours / thirds), hours / thirds].map((offset) => {
    const hour = (offset + (hue * hours) / degreesPerTurn) % hours;
    const share = Math.max(-1, Math.min(hour - quarter, thirds * quarter - hour, 1));
    return Math.round(maxChannel * (lightness - chroma * share));
  });
}

/** `fraction` of the way from one color's channels to a '#rrggbb' color. */
function mixChannels(from: Channels, to: string, fraction: number): Channels {
  const toChannels = channelsOf(to);
  return from.map((channel, index) =>
    Math.round(linearInterpolation(channel, toChannels[index], fraction)),
  );
}

/** OKLab: linear red, green and blue → the long, medium and short cones' responses. */
const toCones = [
  { red: 0.4122214708, green: 0.5363325363, blue: 0.0514459929 },
  { red: 0.2119034982, green: 0.6806995451, blue: 0.1073969566 },
  { red: 0.0883024619, green: 0.2817188376, blue: 0.6299787005 },
];
/** OKLab: the cube roots of the cones' responses → lightness, green–red and blue–yellow. */
const toLab = [
  { long: 0.2104542553, medium: 0.793617785, short: -0.0040720468 },
  { long: 1.9779984951, medium: -2.428592205, short: 0.4505937099 },
  { long: 0.0259040371, medium: 0.7827717662, short: -0.808675766 },
];
/** sRGB: the straight segment near black, and the curve beyond it. */
const srgbKnee = 0.04045;
const srgbSlope = 12.92;
const srgbOffset = 0.055;
const srgbGamma = 2.4;

function linearOf(channel: number): number {
  const value = channel / maxChannel;
  if (value <= srgbKnee) {
    return value / srgbSlope;
  }
  return ((value + srgbOffset) / (1 + srgbOffset)) ** srgbGamma;
}

/** A color in OKLab, where distances match how different colors look: [lightness, a, b]. */
export function oklabOf(channels: Channels): number[] {
  const [red, green, blue] = channels.map(linearOf);
  const [long, medium, short] = toCones.map((row) =>
    Math.cbrt(row.red * red + row.green * green + row.blue * blue),
  );
  return toLab.map((row) => row.long * long + row.medium * medium + row.short * short);
}
