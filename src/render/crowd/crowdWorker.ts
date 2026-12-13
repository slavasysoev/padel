// Draws the spectators' sprites off the main thread: gets a share of the crowd, sends back each
// spectator's sheet as soon as it is ready, in the same order.
import { packSheet } from '../../gfx/spriteSheet.js';
import { spectatorSprites } from './crowdFrames.js';
import { bakeFirstSprite, type Spectator } from './spectators.js';

/** The spectators to draw: in their first pose only, or in every pose. */
export type CrowdOrder = { spectators: Spectator[]; isFirstPoseOnly: boolean };

self.onmessage = (event: MessageEvent<CrowdOrder>) => {
  const { spectators, isFirstPoseOnly } = event.data;
  for (const spectator of spectators) {
    const sprites = isFirstPoseOnly ? [bakeFirstSprite(spectator)] : spectatorSprites(spectator);
    const packed = packSheet(sprites);
    self.postMessage(packed, { transfer: [packed.bytes.buffer] });
  }
};
