import { botBehavior } from '../../config/bots.js';
import { centerX } from '../../config/court.js';
import { prediction } from '../../config/physics.js';
import {
  comfortZ,
  inertia,
  preparationTime,
  reach,
  swingContact,
  swingTime,
} from '../../config/players.js';
import { tapped } from '../../input/keyboard.js';
import { reachOf } from '../abilities/abilities.js';
import {
  courtHalfOf,
  distanceFrom,
  distanceToNet,
  forwardOf,
  teams,
  yFromBaseline,
} from '../geometry.js';
import { judgeBallEvent, type RallySituation } from '../rules/judge.js';
import { runSpeedOf } from './players.js';
import { stepBall } from '../ball/physics.js';
import { callShout, leaveShout, shout } from '../rules/rally.js';
import { ballSeenBy } from '../abilities/shotAbilities.js';
import {
  aimSwing,
  botGanchoStyle,
  botOverheadStyle,
  isOverheadHeight,
  isOverheadStyle,
} from '../shots/shots.js';
import { isTraining, matchState, rallyState, teamPlayers, timeSinceLastHit } from '../state.js';
import { zoneShiftOf } from './trust.js';
import {
  BotState,
  Phase,
  PhysicsEventType,
  SwingStyle,
  type Intercept,
  type Player,
  type Team,
} from '../types.js';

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
  rallyState.returningTeam = null;
  for (const team of teams) {
    const players = teamPlayers(team);
    for (const player of players) {
      player.botState = BotState.Home;
      player.chaseTarget = null;
    }
    if (matchState.phase !== Phase.Rally || rallyState.lastHitTeam === team) {
      continue;
    }

    const intercepts = predictIntercepts(team);
    if (!intercepts.length) {
      continue;
    }
    rallyState.returningTeam = team;
    // A human steps there on their own once they press hit close to it.
    for (const player of players) {
      if (player.controls) {
        player.chaseTarget = chooseIntercept(player, intercepts);
      }
    }

    const reference = intercepts.find((intercept) => intercept.bounces >= 1) ?? intercepts[0];
    const chaser = applyHumanCall(players, receiverOf(players, reference.x));
    rallyState.receiver = chaser;
    // The bot of the training only feeds the ball.
    if (chaser.controls || isTraining()) {
      continue;
    }
    if (timeSinceLastHit() < chaser.reactionDelay) {
      chaser.botState = BotState.Wait;
      continue;
    }
    chaser.botState = BotState.Chase;
    chaser.chaseTarget = chooseIntercept(chaser, intercepts);
    callBall(chaser, players.length, reference.x);
    planSwing(chaser, chaser.chaseTarget);
    windUpSwing(chaser, chaser.chaseTarget);
  }
}

/**
 * Who takes a ball arriving at x: the player a human's call gave it to, otherwise the one on whose
 * side of the border it arrives. A serve is returned by the one it is served to.
 */
function receiverOf(players: Player[], x: number): Player {
  const border = rallyState.isServe ? centerX : centerX + zoneShiftOf(players[0].team);
  if (rallyState.calledReceiver?.team === players[0].team) {
    return rallyState.calledReceiver;
  }
  return players.find((player) => player.homeX > centerX === x > border) ?? players[0];
}

/**
 * A human pressing call swaps who takes the ball with the bot partner: they shout, and the choice
 * is kept in `rallyState.calledReceiver` until the next hit. Returns who takes it now.
 */
function applyHumanCall(players: Player[], receiver: Player): Player {
  const caller = players.find((player) => player.controls && tapped(player.controls.call));
  const bot = players.find((player) => !player.controls);
  if (!caller || !bot || rallyState.isServe) {
    return receiver;
  }
  const isTaking = receiver === bot;
  const called = isTaking ? caller : bot;
  shout(caller, isTaking ? callShout : leaveShout);
  rallyState.calledReceiver = called;
  return called;
}

/**
 * In doubles a bot setting off to the ball sometimes calls it, once per incoming ball; always, if
 * the ball arrives at x on the partner's side.
 */
function callBall(player: Player, teamSize: number, x: number): void {
  if (rallyState.isCallDecided || teamSize < 2) {
    return;
  }
  rallyState.isCallDecided = true;
  const isOnPartnersSide = player.homeX > centerX !== x > centerX;
  if (isOnPartnersSide || Math.random() < botBehavior.callChance) {
    shout(player, callShout);
  }
}

/** The bot picks its stroke as it begins to take the racket back, so the backswing is its own. */
function planSwing(player: Player, target: Intercept): void {
  if (target.time <= swingTime * swingContact + preparationTime) {
    player.plannedStyle = plannedStyleOf(player, target);
  }
}

/** The stroke already picked, if it still suits the ball; else a new pick. */
export function plannedStyleOf(player: Player, target: Intercept): SwingStyle {
  const planned = player.plannedStyle;
  if (planned !== null && isStyleFor(planned, target)) {
    return planned;
  }
  if (target.isContraparedBall) {
    return SwingStyle.Contrapared;
  }
  if (isOverheadHeight(target.z)) {
    return botOverheadStyle(player, target.y);
  }
  if (target.bounces === 0) {
    return botGanchoStyle(player, target.z, target.y) ?? SwingStyle.Volley;
  }
  return SwingStyle.Ground;
}

function isStyleFor(style: SwingStyle, target: Intercept): boolean {
  if (target.isContraparedBall) {
    return style === SwingStyle.Contrapared;
  }
  if (isOverheadHeight(target.z)) {
    return isOverheadStyle(style) && style !== SwingStyle.Gancho;
  }
  if (target.bounces === 0) {
    return style === SwingStyle.Volley || style === SwingStyle.Gancho;
  }
  return style === SwingStyle.Ground;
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
  player.swingStyle = plannedStyleOf(player, target);
  player.plannedStyle = null;
  aimSwing(player, target.x, target.y, target.z);
}
