import { describe, expect, it, vi } from 'vitest';
import { fitFrame, frame, onFrameResize } from './frame.js';

describe('fitFrame', () => {
  it('keeps the integer scale and adds the same margins on both sides', () => {
    expect(fitFrame(1920, 950)).toBe(2);
    expect(frame).toEqual({
      left: -160,
      top: -58,
      right: 800,
      bottom: 418,
      width: 960,
      height: 476,
    });
  });

  it('shows just the screen in a window of its proportions', () => {
    expect(fitFrame(1920, 1080)).toBe(3);
    expect(frame).toMatchObject({ left: 0, top: 0, width: 640, height: 360 });
  });

  it('scales down to a small window', () => {
    expect(fitFrame(320, 400)).toBe(0.5);
    expect(frame).toMatchObject({ left: 0, top: -90, width: 640, height: 540 });
  });

  it('grows no larger than the largest frame', () => {
    expect(fitFrame(1270, 2000)).toBe(1);
    expect(frame).toMatchObject({ left: -160, top: -90, width: 960, height: 540 });
  });

  it('tells only about a changed size', () => {
    fitFrame(1280, 720);
    const listener = vi.fn();
    onFrameResize(listener);
    fitFrame(1920, 1080);
    expect(listener).not.toHaveBeenCalled();
    fitFrame(1920, 950);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
