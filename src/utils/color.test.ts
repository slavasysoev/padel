import { describe, expect, it } from 'vitest';
import { channelsOf } from './color.js';

describe('channelsOf', () => {
  it('splits #rrggbb into red, green and blue', () => {
    expect(channelsOf('#ff8001')).toEqual([255, 128, 1]);
  });
});
