/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { centerX, courtLength, courtWidth, netY, serviceDistance } from '../../config/court.js';
import { palette } from '../../config/palette.js';
import { colors } from '../../config/render.js';
import { type LayerImage, readAseLayers } from '../../gfx/aseFile.js';
import { projectToScreen } from '../../gfx/projection.js';
import { channelsOf } from '../../utils/color.js';
import { pictureArea } from '../themes/theme.js';

const venues = ['club', 'station'];
/** The layers the themes draw, and those only the club or the station has. */
const commonLayers = ['backdrop', 'besideCourt', 'foregroundLeft', 'foregroundRight'];
const ownLayers: Record<string, string> = { club: 'lamps', station: 'lights' };
/** How far from the line the rules have the picture's line may be drawn, pixels. */
const slack = 1;
/** Where along each line it is looked for. */
const samples = [0.2, 0.4, 0.6, 0.8];

async function layersOf(venue: string): Promise<Map<string, LayerImage>> {
  const bytes = readFileSync(new URL(`../../../assets/${venue}/${venue}.ase`, import.meta.url));
  return readAseLayers(new Uint8Array(bytes));
}

/** Whether the line's color is at the screen point or `slack` pixels around it. */
function isLineAt(image: LayerImage, [screenX, screenY]: [number, number]): boolean {
  const [red, green, blue] = channelsOf(colors.lines);
  const x = Math.round(screenX - pictureArea.left);
  const y = Math.round(screenY - pictureArea.top);
  for (let dy = -slack; dy <= slack; dy++) {
    for (let dx = -slack; dx <= slack; dx++) {
      const at = ((y + dy) * image.width + x + dx) * 4;
      const pixel = [...image.data.subarray(at, at + 4)];
      if (pixel.join() === [red, green, blue, 255].join()) {
        return true;
      }
    }
  }
  return false;
}

/** The lines not hidden by the side walls' frames, from and to, meters on the floor. */
const lines = [
  { from: [0, 0], to: [courtWidth, 0] },
  { from: [0, courtLength], to: [courtWidth, courtLength] },
  { from: [0, netY - serviceDistance], to: [courtWidth, netY - serviceDistance] },
  { from: [0, netY + serviceDistance], to: [courtWidth, netY + serviceDistance] },
  { from: [centerX, netY - serviceDistance], to: [centerX, netY + serviceDistance] },
];

describe.each(venues)('the %s picture', (venue) => {
  it('has the layers the game draws, of the pictures’ size', async () => {
    const layers = await layersOf(venue);
    for (const name of [...commonLayers, ownLayers[venue]]) {
      expect(layers.get(name), name).toMatchObject({
        width: pictureArea.width,
        height: pictureArea.height,
      });
    }
  });

  it('is drawn in the palette’s colors, some seen through', async () => {
    const paletteColors = new Set(
      Object.values(palette)
        .flat()
        .map((color) => channelsOf(color).join()),
    );
    for (const [name, layer] of await layersOf(venue)) {
      const offPalette = new Set<string>();
      for (let at = 0; at < layer.data.length; at += 4) {
        const alpha = layer.data[at + 3];
        const channels = [...layer.data.subarray(at, at + 3)].join();
        if (alpha !== 0 && !paletteColors.has(channels)) {
          offPalette.add(`${channels},${alpha}`);
        }
      }
      expect([...offPalette], name).toEqual([]);
    }
  });

  it('has the court’s lines where the rules have them', async () => {
    const backdrop = (await layersOf(venue)).get('backdrop');
    expect(backdrop).toBeDefined();
    for (const { from, to } of lines) {
      for (const share of samples) {
        const x = from[0] + (to[0] - from[0]) * share;
        const y = from[1] + (to[1] - from[1]) * share;
        const point = projectToScreen(x, y, 0);
        expect(backdrop && isLineAt(backdrop, point), `${x} m, ${y} m`).toBe(true);
      }
    }
  });
});
