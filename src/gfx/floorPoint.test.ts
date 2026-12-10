import { describe, expect, it } from 'vitest';
import { floorPointAt, projectToScreen } from './projection.js';

describe('floorPointAt', () => {
  it('turns the projection of a floor point back', () => {
    const [screenX, screenY] = projectToScreen(2.5, 7, 0);
    const point = floorPointAt(screenX, screenY);
    expect(point.x).toBeCloseTo(2.5);
    expect(point.y).toBeCloseTo(7);
  });
});
