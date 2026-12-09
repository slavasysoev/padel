// Motion of the interface: a changed number hops, a banner slides in from the top, a curtain
// opens on a new match or set. Each is a function of the time since its cause, so the screens
// stay free of timers; `elapsedSinceChange` remembers what the screens showed.
import { motion } from '../../config/render.js';
import { frame } from '../../gfx/frame.js';

const watched = new Map<string, { value: string; time: number }>();

/**
 * Seconds since `value` last differed under `key`, as of `time`; Infinity until the first change,
 * so a screen is not animated just for being opened.
 */
export function elapsedSinceChange(key: string, value: string, time: number): number {
  const seen = watched.get(key);
  if (!seen) {
    watched.set(key, { value, time: -Infinity });
    return Infinity;
  }
  if (seen.value !== value) {
    seen.value = value;
    seen.time = time;
  }
  return time - seen.time;
}

/** A hop up and back, pixels up from the resting place: 0 once it is over. */
export function popOffset(elapsed: number): number {
  if (elapsed >= motion.popTime) {
    return 0;
  }
  return 0 - Math.round(Math.sin((elapsed / motion.popTime) * Math.PI) * motion.popHeight);
}

/** Where a panel `distance` pixels below the frame's top edge is while it slides in from it, relative to its place. */
export function slideOffset(elapsed: number, distance: number): number {
  const share = Math.min(1, elapsed / motion.slideTime);
  return 0 - Math.round((1 - easeOut(share)) * distance);
}

const easeExponent = 3;

function easeOut(share: number): number {
  return 1 - (1 - share) ** easeExponent;
}

/** Height of each of the two bars of the curtain that opens from the middle; 0 — open. */
export function curtainBarHeight(elapsed: number, duration = motion.curtainTime): number {
  const share = Math.min(1, elapsed / duration);
  return Math.round((frame.height / 2) * (1 - easeOut(share)));
}
