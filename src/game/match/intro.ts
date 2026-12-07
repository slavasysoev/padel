// The intro before the first serve of a demo: the players come in through the side doorway,
// shake hands across the net and warm up while the crowd takes its seats. The moves are in players.ts.
import { besideCourtReach, intro } from '../../config/players.js';
import { yFromNet } from '../geometry.js';
import { updatePlayer } from '../players/players.js';
import { walkToServe } from '../shots/serve.js';
import { displayState, matchState } from '../state.js';
import { Phase } from '../types.js';

/** Puts the players beside the court, one behind another, and begins the intro. */
export function startIntro(): void {
  for (const player of matchState.players) {
    const fromNet = intro.entranceFromNet + player.indexInTeam * intro.queueGap;
    player.x = -besideCourtReach;
    player.y = yFromNet(player.team, fromNet);
  }
  matchState.introElapsed = 0;
  matchState.phase = Phase.Intro;
}

/** One frame of the intro. The match does not begin before the crowd is seated. */
export function updateIntro(deltaTime: number): void {
  matchState.introElapsed += deltaTime;
  for (const player of matchState.players) {
    updatePlayer(player, deltaTime);
  }
  if (displayState.isCrowdSeated && matchState.introElapsed >= intro.endAt) {
    walkToServe(true);
  }
}
