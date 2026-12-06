import { linearInterpolation } from './math.js';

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
  const fromChannels = channelsOf(from);
  const toChannels = channelsOf(to);
  const channels = fromChannels.map((channel, index) =>
    Math.round(linearInterpolation(channel, toChannels[index], fraction)),
  );
  const hex = channels.map((channel) =>
    channel.toString(hexRadix).padStart(hexDigitsPerChannel, '0'),
  );
  return `#${hex.join('')}`;
}
