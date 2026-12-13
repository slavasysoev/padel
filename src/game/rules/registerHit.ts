// A hit starts the rally anew from the ball it plays: the counters, the formations, the decoy.
import { updateFormations } from '../players/formation.js';
import { popDecoy } from '../abilities/shotAbilities.js';
import { matchState, rallyState } from '../state.js';
import { creditReturn, isAgainstAbility } from '../players/trust.js';
import { challengesNow, recordReturn } from '../players/weaknesses.js';
import type { Team, Player } from '../types.js';

/** Resets the rally counters for a new hit by `team`; a serve starts a fresh rally. */
export function registerHit(team: Team, isServe: boolean, hitter: Player | null): void {
  // Read off the incoming ball, before this hit takes its place.
  if (!isServe) {
    creditReturn();
    recordReturn();
  }
  rallyState.answeredChallenges = isServe ? [] : challengesNow();
  rallyState.challenges = [];
  rallyState.isHardReturn = !isServe && hitter !== null && isAgainstAbility(hitter);
  rallyState.lastHitTeam = team;
  rallyState.lastHitter = hitter;
  rallyState.bounces = 0;
  rallyState.isServe = isServe;
  rallyState.isNetTouched = false;
  rallyState.isOffBackGlass = false;
  rallyState.lastHitTime = matchState.time;
  rallyState.hits = isServe ? 0 : rallyState.hits + 1;
  rallyState.isCallDecided = false;
  rallyState.receiver = null;
  rallyState.calledReceiver = null;
  rallyState.lastShotAbility = null;
  updateFormations();
  popDecoy();
}
