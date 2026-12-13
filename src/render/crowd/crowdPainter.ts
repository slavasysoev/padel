// The spectators' sprites, drawn off the main thread.
import { maxCrowdPainters } from '../../config/render.js';
import { sheetOf, type PackedSheet, type SpriteSheet } from '../../gfx/spriteSheet.js';
import type { CrowdOrder } from './crowdWorker.js';
import type { Spectator } from './spectators.js';

/**
 * Has the spectators' sprites drawn in workers, each its share of the crowd: in their first pose
 * only, or in every pose. Resolves with their sheets by spectator index.
 */
export async function paintCrowd(
  spectators: Spectator[],
  isFirstPoseOnly: boolean,
): Promise<Map<number, SpriteSheet>> {
  const painters = Math.min(navigator.hardwareConcurrency, maxCrowdPainters);
  const shareSize = Math.ceil(spectators.length / painters);
  const shares: Spectator[][] = [];
  for (let start = 0; start < spectators.length; start += shareSize) {
    shares.push(spectators.slice(start, start + shareSize));
  }
  const painted = await Promise.all(
    shares.map((share) => paintShare({ spectators: share, isFirstPoseOnly })),
  );
  return new Map(painted.flatMap((sheets) => [...sheets]));
}

function paintShare(order: CrowdOrder): Promise<Map<number, SpriteSheet>> {
  const { spectators } = order;
  return new Promise((done, fail) => {
    const painter = new Worker(new URL('./crowdWorker.js', import.meta.url), { type: 'module' });
    painter.onerror = (event) => {
      fail(new Error(`the crowd worker failed: ${event.message}`));
    };
    const sheets = new Map<number, SpriteSheet>();
    painter.onmessage = (event: MessageEvent<PackedSheet>) => {
      // The sheets come in the order of the spectators.
      sheets.set(spectators[sheets.size].index, sheetOf(event.data));
      if (sheets.size === spectators.length) {
        painter.terminate();
        done(sheets);
      }
    };
    painter.postMessage(order);
  });
}
