// How a player's body shows the ability being used. The data is written by the pose editor:
// `npm start`, then /support/poseEditor.html.
import type { Stance, SwingPose } from '../../gfx/character/types.js';
import type { Ability } from '../../game/types.js';
import data from './castPoses.json';

/** The arms go from `swing` to `swingTo` while the ability is shown. */
export type CastPose = { swing: SwingPose; swingTo: SwingPose; stance: Stance; lean: number };

/**
 * A shot ability armed holds the racket up; the freeze is thrown from the chest, the mana pulled
 * back to it; the dash goes low; the stomp lands with the knees bent, the knee drawn up before it
 * in `stompWindUp`.
 */
// JSON widens the string unions to string; the pose editor writes only valid ones.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
export const casts = data as { abilities: Record<Ability, CastPose>; stompWindUp: CastPose };
export const { abilities: castPoses, stompWindUp } = casts;
