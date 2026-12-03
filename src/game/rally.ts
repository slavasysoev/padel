// What happens during a rally: hits, ball events, faults and the end of a point.
import { crowdReactToNet, crowdReactToPoint } from '../audio/crowd.js';
import { playSound } from '../audio/effects.js';
import { crowd } from '../config/crowd.js';
import { bodyHit } from '../config/players.js';
import { servesPerPoint, timing } from '../config/rules.js';
import { crowdView } from '../config/venue.js';
import { opponentOf } from './geometry.js';
import { judgeBallEvent } from './judge.js';
import { ball, displayState, distanceToBall, matchState, rallyState } from './state.js';
import type { PendingResult, PhysEvent, Team } from './types.js';

/** Resets the rally counters for a new hit by `team`; a serve starts a fresh rally. */
export function registerHit(team: Team, isServe: boolean): void {
  rallyState.lastHitTeam = team;
  rallyState.bounces = 0;
  rallyState.isServe = isServe;
  rallyState.netTouched = false;
  rallyState.lastHitTime = matchState.time;
  rallyState.elapsed = 0;
  rallyState.hits = isServe ? 0 : rallyState.hits + 1;
}

/** Applause and the winner's/loser's jingle. */
export function celebratePoint(winner: Team, rallyHits: number): void {
  playSound(winner === 0 ? 'win' : 'lose');
  crowdReactToPoint(rallyHits);
}

function beginPointPause(
  result: PendingResult,
  reason: string,
  headline: string,
  duration: number,
): void {
  matchState.phase = 'pointOver';
  matchState.pendingResult = result;
  displayState.pointReason = reason;
  displayState.pointHeadline = headline;
  matchState.pointPauseRemaining = duration;
  displayState.landing = null;
}

export function endPoint(winner: Team, reason: string): void {
  if (matchState.phase !== 'rally') {
    return;
  }
  beginPointPause(
    { kind: 'point', winner },
    reason,
    winner === 0 ? 'YOUR POINT!' : 'OPPONENT POINT',
    timing.pointPause,
  );
  celebratePoint(winner, rallyState.hits);
  const cheer = crowdView.cheer;
  displayState.cheerRemaining = Math.min(cheer.max, cheer.base + cheer.perHit * rallyState.hits);
}

function fault(team: Team, reason: string): void {
  if (matchState.phase !== 'rally') {
    return;
  }
  if (!rallyState.isServe) {
    endPoint(opponentOf(team), reason);
    return;
  }
  matchState.faults++;
  if (matchState.faults >= servesPerPoint) {
    endPoint(opponentOf(team), 'DOUBLE FAULT');
    return;
  }
  beginPointPause({ kind: 'secondServe' }, 'FAULT', 'SECOND SERVE', timing.secondServePause);
  playSound('net');
  crowdReactToNet(crowd.faultOoh);
}

/** Reaction to the ball's physical events: sound, marks and rules. */
export function onBallEvent(event: PhysEvent): void {
  if (event.type === 'floor') {
    displayState.marks.push({ x: ball.x, y: ball.y, life: 1 });
    playSound('bounce');
  } else if (event.type === 'wall') {
    playSound('wall');
  } else if (event.type === 'net') {
    playSound('net');
  }

  if (matchState.phase !== 'rally') {
    return;
  }
  if (event.type === 'net') {
    // The ball clipped the cable during a rally — the stands gasp.
    if (!rallyState.netTouched && !rallyState.isServe) {
      crowdReactToNet();
    }
    rallyState.netTouched = true;
    return;
  }
  if (event.type === 'floor') {
    rallyState.bounces++;
  }
  const judgement = judgeBallEvent(event, ball, rallyState);
  if (judgement.kind === 'fault') {
    fault(rallyState.lastHitTeam, judgement.reason);
  } else if (judgement.kind === 'pointForLastHitter') {
    endPoint(rallyState.lastHitTeam, judgement.reason);
  } else if (judgement.kind === 'let') {
    beginPointPause({ kind: 'let' }, '', 'LET', timing.secondServePause);
  }
}

/** The ball touched a player's body: their team loses the point. */
export function checkBodyHits(): void {
  if (matchState.phase !== 'rally' || ball.isOut) {
    return;
  }
  for (const player of matchState.players) {
    const isHitterSafe =
      player.team === rallyState.lastHitTeam && rallyState.elapsed < bodyHit.hitterGrace;
    if (!isHitterSafe && ball.z < bodyHit.height && distanceToBall(player) < bodyHit.radius) {
      endPoint(opponentOf(player.team), 'HIT BY BALL');
      return;
    }
  }
}
