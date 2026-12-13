import { describe, expect, it } from 'vitest';
import { readAseLayers } from '../src/gfx/aseFile.js';
import { writeAse } from './aseWrite.js';

describe('writeAse', () => {
  it('writes the layers as the game reads them', async () => {
    const width = 5;
    const height = 3;
    const drawn = new Uint8ClampedArray(width * height * 4);
    // Two pixels apart: the cel is cut to the box holding them.
    drawn.set([10, 20, 30, 255], (1 * width + 1) * 4);
    drawn.set([40, 50, 60, 128], (2 * width + 3) * 4);
    const empty = new Uint8ClampedArray(width * height * 4);
    const bytes = writeAse({
      width,
      height,
      grid: { width: 1, height: 1 },
      palette: ['#000000', '#ffffff'],
      layers: [
        { name: 'drawn', data: drawn },
        { name: 'empty', data: empty },
      ],
    });
    const layers = await readAseLayers(bytes);
    expect([...layers.keys()]).toEqual(['drawn', 'empty']);
    expect(layers.get('drawn')?.data).toEqual(drawn);
    expect(layers.get('empty')?.data).toEqual(empty);
  });
});
