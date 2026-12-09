import { MusicCue } from '../../config/music.js';
import { pointStake, Stake } from '../rules/stakes.js';
import { isTraining, matchState, menuState } from '../state.js';
import { Phase, Team } from '../types.js';

/**
 * The music the moment asks for: the menu themes, tension while a set or the match hangs on the
 * point (quiet once the point is decided), and the end of the match. Demos and training are silent.
 */
export function musicCue(): MusicCue {
  if (menuState.isOpen) {
    return MusicCue.Menu;
  }
  if (matchState.isDemo || isTraining()) {
    return MusicCue.Silence;
  }
  if (matchState.phase === Phase.GameOver) {
    return matchState.winner === Team.First ? MusicCue.Victory : MusicCue.Defeat;
  }
  const atStake = pointStake();
  if (!atStake || matchState.pendingResult?.kind === 'point') {
    return MusicCue.Silence;
  }
  return atStake.stake === Stake.Match ? MusicCue.MatchPoint : MusicCue.SetPoint;
}
