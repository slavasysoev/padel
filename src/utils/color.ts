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
  const channels = mixChannels(channelsOf(from), to, fraction);
  const hex = channels.map((channel) =>
    channel.toString(hexRadix).padStart(hexDigitsPerChannel, '0'),
  );
  return `#${hex.join('')}`;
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
export function mixChannels(from: Channels, to: string, fraction: number): Channels {
  const toChannels = channelsOf(to);
  return from.map((channel, index) =>
    Math.round(linearInterpolation(channel, toChannels[index], fraction)),
  );
}
