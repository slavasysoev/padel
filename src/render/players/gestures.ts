// The data is written by the pose editor: `npm start`, then /support/poseEditor.html.
import type { Reaction } from '../../game/players/reactions.js';
import type { Gesture } from './reactions.js';
import data from './gestures.json';

/** How each reaction to a point looks. */
// JSON widens the string unions to string; the pose editor writes only valid ones.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
export const gestures = data as Record<Reaction, Gesture>;
