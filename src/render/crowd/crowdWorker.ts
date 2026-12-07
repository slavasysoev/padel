// Draws the spectators' sprites off the main thread: gets the whole crowd, sends back each
// spectator's sheet as soon as it is ready, in the same order.
import { packSheet } from '../../gfx/spriteSheet.js';
import { spectatorSprites } from './crowdFrames.js';
import type { Spectator } from './spectators.js';

self.onmessage = (event: MessageEvent<Spectator[]>) => {
  for (const spectator of event.data) {
    const packed = packSheet(spectatorSprites(spectator));
    self.postMessage(packed, { transfer: [packed.bytes.buffer] });
  }
};
