import { botBehavior } from '../config/bots.js';
import { centerX } from '../config/court.js';
import { prediction } from '../config/physics.js';
import { comfortZ, inertia, reach, swingContact, swingTime } from '../config/players.js';
import { reachOf } from './abilities.js';
import {
  courtHalfOf,
  distanceFrom,
  distanceToNet,
  forwardOf,
  teams,
  yFromBaseline,
} from './geometry.js';
import { judgeBallEvent, type RallySituation } from './judge.js';
import { runSpeedOf } from './players.js';
import { stepBall } from './physics.js';
import { callShout, shout } from './rally.js';
import { ballSeenBy } from './shotAbilities.js';
import { aimSwing, botGanchoStyle, botOverheadStyle, isOverheadHeight } from './shots.js';
import { matchState, rallyState, teamPlayers, timeSinceLastHit } from './state.js';
import {
  BotState,
  Phase,
  PhysicsEventType,
  SwingStyle,
  type Intercept,
  type Player,
  type Team,
} from './types.js';

/**
 * Simulates the ball's flight, as the team sees it, and collects the points where the team can
 * legally return it. Empty list — the ball is "bad" (out, glass, net) and should be let go.
 */
function predictIntercepts(team: Team): Intercept[] {
  const probe = ballSeenBy(team);
  const situation: RallySituation = {
    lastHitTeam: rallyState.lastHitTeam,
    bounces: rallyState.bounces,
    isServe: rallyState.isServe,
    isNetTouched: rallyState.isNetTouched,
  };
  const results: Intercept[] = [];
  for (let step = 0; step < prediction.interceptSteps; step++) {
    for (const event of stepBall(probe, prediction.stepTime)) {
      if (event.type === PhysicsEventType.Floor) {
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
    const isReachable =
      probe.z >= botBehavior.candidateMinZ && probe.z <= botBehavior.candidateMaxZ;
    if (
      courtHalfOf(probe.y) === team &&
      isReachable &&
      !(situation.isServe && situation.bounces === 0)
    ) {
      results.push({
        x: probe.x,
        y: probe.y,
        z: probe.z,
        time: (step + 1) * prediction.stepTime,
        bounces: situation.bounces,
        isContraparedBall: isFlyingIntoOwnGlass(probe, team),
      });
    }
  }
  return results;
}

/** Whether the ball is flying back into the team's own glass, close enough to be played off it. */
export function isFlyingIntoOwnGlass(ball: { y: number; velocityY: number }, team: Team): boolean {
  return (
    ball.velocityY * forwardOf(team) < 0 &&
    Math.abs(ball.y - yFromBaseline(team, 0)) < botBehavior.contraparedWallDistance
  );
}

/** How much farther the player has to run than they can by the intercept; ≤ 0 — in time. */
function slackOf(player: Player, intercept: Intercept): number {
  // Long arms reach farther.
  const distanceToRun =
    distanceFrom(player, intercept.x, intercept.y) -
    botBehavior.reachSlack -
    (reachOf(player) - reach);
  // Setting off from a standstill, half the acceleration time is lost to speeding up.
  const runTime = Math.max(0, intercept.time - inertia.accelerationTime / 2);
  return distanceToRun - runSpeedOf(player) * runTime;
}

/**
 * The first point at a comfortable height the bot can reach in time; otherwise the first one
 * in time at any height; otherwise the one where it is least late.
 */
function chooseIntercept(player: Player, intercepts: Intercept[]): Intercept {
  const isDeep = distanceToNet(player.y) > botBehavior.volleyZone;
  const bounced = intercepts.filter((intercept) => intercept.bounces >= 1);
  // From the back line the bot waits for the bounce.
  if (isDeep && bounced.length) {
    intercepts = bounced;
  }
  const comfortable = intercepts.find(
    (intercept) => intercept.z >= comfortZ && slackOf(player, intercept) <= 0,
  );
  if (comfortable) {
    return comfortable;
  }
  let best = intercepts[0];
  let bestSlack = Infinity;
  for (const intercept of intercepts) {
    const slack = slackOf(player, intercept);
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
      player.botState = BotState.Home;
      player.chaseTarget = null;
    }
    rallyState.teamIsReturning[team] = false;
    if (matchState.phase !== Phase.Rally || rallyState.lastHitTeam === team) {
      continue;
    }

    const intercepts = predictIntercepts(team);
    if (!intercepts.length) {
      continue;
    }
    rallyState.teamIsReturning[team] = true;
    // A human steps there on their own once they press hit close to it.
    for (const player of players) {
      if (player.controls) {
        player.chaseTarget = chooseIntercept(player, intercepts);
      }
    }

    // The one on whose half the ball will arrive runs.
    const reference = intercepts.find((intercept) => intercept.bounces >= 1) ?? intercepts[0];
    const chaser =
      players.find((player) => player.homeX > centerX === reference.x > centerX) ?? players[0];
    if (chaser.controls) {
      continue;
    }
    if (timeSinceLastHit() < chaser.reactionDelay) {
      chaser.botState = BotState.Wait;
      continue;
    }
    chaser.botState = BotState.Chase;
    chaser.chaseTarget = chooseIntercept(chaser, intercepts);
    callBall(chaser, players.length);
    windUpSwing(chaser, chaser.chaseTarget);
  }
}

/** In doubles a bot setting off to the ball sometimes calls it, once per incoming ball. */
function callBall(player: Player, teamSize: number): void {
  if (rallyState.isBallCalled || teamSize < 2) {
    return;
  }
  rallyState.isBallCalled = true;
  if (Math.random() < botBehavior.callChance) {
    shout(player, callShout);
  }
}

/** The bot within reach starts its swing ahead, so the racket meets the ball mid-swing. */
function windUpSwing(player: Player, target: Intercept): void {
  if (player.swingRemaining > 0 || target.time > swingTime * swingContact) {
    return;
  }
  if (distanceFrom(player, target.x, target.y) > reachOf(player)) {
    return;
  }
  player.swingRemaining = swingTime;
  player.swingHasHit = false;
  if (target.isContraparedBall) {
    player.swingStyle = SwingStyle.Contrapared;
  } else if (isOverheadHeight(target.z)) {
    player.swingStyle = botOverheadStyle(player);
  } else if (target.bounces === 0) {
    player.swingStyle = botGanchoStyle(player, target.z, target.y) ?? SwingStyle.Volley;
  } else {
    player.swingStyle = SwingStyle.Ground;
  }
  aimSwing(player, target.x, target.y, target.z);
}
