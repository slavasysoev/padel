const hexRadix = 16;
const hexDigitsPerChannel = 2;
const byteBits = 8;
const byteMask = 0xff;

const hexColor = /^#[0-9a-f]{6}$/i;
/** How bright a color looks: its channels weighed as the eye weighs them, 0..1 each. */
const lumaWeights = { red: 0.299, green: 0.587, blue: 0.114 };
const maxChannel = 255;

/** '#rrggbb' → [red, green, blue], 0..255 each. */
export function channelsOf(color: string): number[] {
  if (!hexColor.test(color)) {
    throw new Error(`color ${color} is not #rrggbb`);
  }
  const value = parseInt(color.slice(1), hexRadix);
  return [2, 1, 0].map((byte) => (value >> (byte * byteBits)) & byteMask);
}

/** How bright the color looks, 0..1. */
export function brightnessOf(color: string): number {
  const [red, green, blue] = channelsOf(color);
  return (red * lumaWeights.red + green * lumaWeights.green + blue * lumaWeights.blue) / maxChannel;
}

/** [red, green, blue], 0..255 each → '#rrggbb'. */
export function hexOf(channels: Channels): string {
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
