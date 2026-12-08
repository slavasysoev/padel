import { describe, expect, it, vi } from 'vitest';
import {
  hashPick,
  hashRandom,
  integerHashRandom,
  pickByChance,
  pickByWeight,
  randomPick,
  seededRandom,
} from './random.js';

describe('random', () => {
  it('seededRandom repeats for the same seed and stays in 0..1', () => {
    const first = seededRandom(42);
    const second = seededRandom(42);
    for (let draw = 0; draw < 100; draw++) {
      const value = first();
      expect(value).toBe(second());
      expect(value).toBeGreaterThan(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('seededRandom differs for different seeds', () => {
    expect(seededRandom(1)()).not.toBe(seededRandom(2)());
  });

  it('hashRandom is fixed by its inputs and stays in 0..1', () => {
    expect(hashRandom(3, 7)).toBe(hashRandom(3, 7));
    expect(hashRandom(3, 7)).not.toBe(hashRandom(7, 3));
    for (let index = 0; index < 100; index++) {
      const value = hashRandom(index, index * 0.37);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('integerHashRandom is fixed by its inputs, differs by salt and stays in [0, 1)', () => {
    expect(integerHashRandom(5, 1)).toBe(integerHashRandom(5, 1));
    expect(integerHashRandom(5, 1)).not.toBe(integerHashRandom(5, 2));
    for (let index = 0; index < 100; index++) {
      const value = integerHashRandom(index, index % 3);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('randomPick uses the given generator', () => {
    const items = ['a', 'b', 'c'] as const;
    expect(randomPick(items, () => 0)).toBe('a');
    expect(randomPick(items, () => 0.5)).toBe('b');
    expect(randomPick(items, () => 0.999)).toBe('c');
  });

  it('hashPick is fixed by its inputs and picks from the items', () => {
    const items = ['a', 'b', 'c'] as const;
    for (let index = 0; index < 100; index++) {
      expect(items).toContain(hashPick(items, index, 1));
      expect(hashPick(items, index, 1)).toBe(hashPick(items, index, 1));
    }
  });

  it('pickByChance lays the chances end to end and falls back past them', () => {
    const choices = [
      ['a', 0.2],
      ['b', 0.3],
    ] as const;
    expect(pickByChance(choices, 'c', () => 0.1)).toBe('a');
    expect(pickByChance(choices, 'c', () => 0.2)).toBe('b');
    expect(pickByChance(choices, 'c', () => 0.49)).toBe('b');
    expect(pickByChance(choices, 'c', () => 0.5)).toBe('c');
  });

  it('pickByWeight picks each as often as its weight, never one of no weight', () => {
    const items = ['a', 'b', 'c'] as const;
    const weightOf = (item: string): number => ({ a: 1, b: 0, c: 3 })[item] ?? 0;
    const pickAt = (roll: number): string => {
      vi.spyOn(Math, 'random').mockReturnValue(roll);
      return pickByWeight(items, weightOf);
    };
    expect(pickAt(0)).toBe('a');
    expect(pickAt(0.24)).toBe('a');
    expect(pickAt(0.25)).toBe('c');
    expect(pickAt(0.999)).toBe('c');
    vi.restoreAllMocks();
  });
});
