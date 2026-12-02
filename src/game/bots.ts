import { botBehavior } from '../config/ai.js';
import { centerX } from '../config/court.js';
import { prediction } from '../config/physics.js';
import { courtHalfOf, distanceToNet, teams } from './geometry.js';
import { judgeBallEvent, type RallySituation } from './judge.js';
import { stepBall } from './physics.js';
import { ball, matchState, rallyState, teamPlayers } from './state.js';
import type { Intercept, Player, Team } from './types.js';

/**
 * Simulates the ball's flight and collects the points where the team can legally return it.
 * Empty list — the ball is "bad" (out, glass, net) and should be let go.
 */
function predictIntercepts(team: Team): Intercept[] {
  const probe = { ...ball };
  const situation: RallySituation = {
    lastHitTeam: rallyState.lastHitTeam,
    bounces: rallyState.bounces,
    isServe: rallyState.isServe,
    netTouched: rallyState.netTouched,
  };
  const results: Intercept[] = [];
  for (let step = 0; step < prediction.interceptSteps; step++) {
    for (const event of stepBall(probe, prediction.stepTime)) {
      if (event.type === 'floor') {
        situation.bounces++;
      }
      const judgement = judgeBallEvent(event, probe, situation);
      if (judgement.kind === 'fault') {
        return [];
      }
      if (judgement.kind === 'pointForLastHitter') {
        return results;
      }
    }
    const reachable = probe.z >= botBehavior.candidateMinZ && probe.z <= botBehavior.candidateMaxZ;
    if (
      courtHalfOf(probe.y) === team &&
      reachable &&
      !(situation.isServe && situation.bounces === 0)
    ) {
      results.push({
        x: probe.x,
        y: probe.y,
        z: probe.z,
        time: (step + 1) * prediction.stepTime,
        bounces: situation.bounces,
      });
    }
  }
  return results;
}

/** The first point the bot can reach in time; otherwise the one where it is least late. */
function chooseIntercept(player: Player, intercepts: Intercept[]): Intercept {
  const isDeep = distanceToNet(player.y) > botBehavior.volleyZone;
  const bounced = intercepts.filter((intercept) => intercept.bounces >= 1);
  // From the back line the bot waits for the bounce.
  if (isDeep && bounced.length) {
    intercepts = bounced;
  }
  let best = intercepts[0];
  let bestSlack = Infinity;
  for (const intercept of intercepts) {
    const distanceToRun =
      Math.hypot(intercept.x - player.x, intercept.y - player.y) - botBehavior.reachSlack;
    const slack = distanceToRun - player.speed * intercept.time;
    if (slack <= 0) {
      return intercept;
    }
    if (slack < bestSlack) {
      bestSlack = slack;
      best = intercept;
    }
  }
  return best;
}

/** Decides which bot runs to the ball and where. */
export function planBots(): void {
  for (const team of teams) {
    const players = teamPlayers(team);
    for (const player of players) {
      player.botState = 'home';
      player.chaseTarget = null;
    }
    rallyState.teamIsReturning[team] = false;
    if (matchState.phase !== 'rally' || rallyState.lastHitTeam === team) {
      continue;
    }

    const intercepts = predictIntercepts(team);
    if (!intercepts.length) {
      continue;
    }
    rallyState.teamIsReturning[team] = true;

    // The one on whose half the ball will arrive runs.
    const reference = intercepts.find((intercept) => intercept.bounces >= 1) ?? intercepts[0];
    const chaser =
      players.length === 1
        ? players[0]
        : (players.find((player) => player.homeX > centerX === reference.x > centerX) ??
          players[0]);
    if (chaser.controls) {
      continue;
    }
    if (matchState.time - rallyState.lastHitTime < chaser.reactionDelay) {
      chaser.botState = 'wait';
      continue;
    }
    chaser.botState = 'chase';
    chaser.chaseTarget = chooseIntercept(chaser, intercepts);
  }
}
