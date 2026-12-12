// The data is written by the pose editor: `npm start`, then /support/poseEditor.html.
import type { Poses } from './types.js';
import data from './poses.json';

export const poses = data as Poses;
