import { describe, expect, it } from 'vitest';
import { rituals } from '../../config/render.js';
import { Ritual, ritualOf } from './reactions.js';

describe('ritualOf', () => {
  const { period, time, stagger } = rituals;

  it('takes its time once a period, another ritual each time', () => {
    expect(ritualOf(0, 0)).toBe(Ritual.Wipe);
    expect(ritualOf(time + 0.01, 0)).toBeNull();
    const shown = [0, 1, 2, 3].map((turn) => ritualOf(turn * period, 0));
    expect(new Set(shown)).toEqual(new Set(Object.values(Ritual)));
  });

  it('the players take turns', () => {
    expect(ritualOf(0, 1)).toBeNull();
    expect(ritualOf(period - stagger, 1)).not.toBeNull();
  });
});
