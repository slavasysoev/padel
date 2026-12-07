import { describe, expect, it } from 'vitest';
import { crowdArrival, stands } from '../../config/venue.js';
import { headingSteps } from '../../gfx/character/types.js';
import { walkAt } from './crowdArrival.js';

const [farStand, nearStand] = stands.segments;

describe('the walk to a seat', () => {
  it('starts at the gap at the net', () => {
    expect(walkAt(farStand.fromY + 1, 0)?.y).toBe(farStand.toY);
    expect(walkAt(nearStand.toY - 1, 0)?.y).toBe(nearStand.fromY);
  });

  it('goes toward the far end in the far stand, toward the camera in the near one', () => {
    expect(walkAt(farStand.fromY + 1, 0)?.heading).toBe(0);
    expect(walkAt(nearStand.toY - 1, 0)?.heading).toBe(headingSteps / 2);
  });

  it('is over once the seat is reached', () => {
    const seatY = farStand.toY - crowdArrival.speed;
    expect(walkAt(seatY, 0.9)).not.toBeNull();
    expect(walkAt(seatY, 1.1)).toBeNull();
  });
});
