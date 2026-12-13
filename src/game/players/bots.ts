import { botBehavior } from '../../config/bots.js';
import { centerX } from '../../config/court.js';
import { comfortZ, preparationTime, swingContact, swingTime } from '../../config/players.js';
import { tapped } from '../../input/keyboard.js';
import { reachOf } from '../abilities/abilities.js';
import { distanceFrom, distanceToNet, teams } from '../geometry.js';
import { botOverheadStyle, botVolleyStyle } from './botShots.js';
import { predictIntercepts, slackOf } from './interception.js';
import { playerOnSide } from './players.js';
import { callShout, leaveShout, shout } from '../rules/rally.js';
import { ballSeenBy } from '../abilities/shotAbilities.js';
import { aimSwing, isOverheadHeight, isOverheadStyle } from '../shots/shots.js';
import { isTraining, matchState, rallyState, teamPlayers, timeSinceLastHit } from '../state.js';
import { zoneShiftOf } from './trust.js';
import {
  BotState,
  Phase,
  SwingStyle,
  type BotPlayer,
  type Intercept,
  type Player,
} from '../types.js';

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

/**
 * Decides who takes the incoming ball, a human's call included, and where each team can meet it;
 * sends the bot that takes it there.
 */
export function planReturn(): void {
  rallyState.returningTeam = null;
  for (const team of teams) {
    const players = teamPlayers(team);
    for (const player of players) {
      player.chaseTarget = null;
      if (!player.controls) {
        player.botState = BotState.Home;
      }
    }
    if (matchState.phase !== Phase.Rally || rallyState.lastHitTeam === team) {
      continue;
    }

    const intercepts = predictIntercepts(ballSeenBy(team), team, {
      lastHitTeam: rallyState.lastHitTeam,
      bounces: rallyState.bounces,
      isServe: rallyState.isServe,
      isNetTouched: rallyState.isNetTouched,
    });
    if (!intercepts?.length) {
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
    const chaser = applyHumanCall(players, receiverOf(players, reference.x, intercepts));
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
 * side of the border it arrives, or their bot partner if only the partner gets to it in time. A
 * serve is returned by the one it is served to.
 */
function receiverOf(players: Player[], x: number, intercepts: Intercept[]): Player {
  const border = rallyState.isServe ? centerX : centerX + zoneShiftOf(players[0].team);
  if (rallyState.calledReceiver?.team === players[0].team) {
    return rallyState.calledReceiver;
  }
  const owner = playerOnSide(players, x > border);
  if (rallyState.isServe || isInTime(owner, intercepts)) {
    return owner;
  }
  // A human isn't left a ball they don't expect.
  const helper = players.find((player) => player !== owner && !player.controls);
  if (helper && (rallyState.receiver === helper || isInTime(helper, intercepts))) {
    return helper;
  }
  return owner;
}

function isInTime(player: Player, intercepts: Intercept[]): boolean {
  const delay = Math.max(0, player.reactionDelay - timeSinceLastHit());
  return intercepts.some((intercept) => slackOf(player, intercept, delay) <= 0);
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
function planSwing(player: BotPlayer, target: Intercept): void {
  if (target.time <= swingTime * swingContact + preparationTime) {
    player.plannedStyle = plannedStyleOf(player, target);
  }
}

/** The stroke already picked, if it still suits the ball; else a new pick. */
export function plannedStyleOf(player: BotPlayer, target: Intercept): SwingStyle {
  const planned = player.plannedStyle;
  if (planned !== null && isStyleFor(planned, target)) {
    return planned;
  }
  if (target.isContraparedBall) {
    return SwingStyle.Contrapared;
  }
  if (isOverheadHeight(target.z)) {
    return botOverheadStyle(player, target);
  }
  if (target.bounces === 0) {
    return botVolleyStyle(player, target);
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
function windUpSwing(player: BotPlayer, target: Intercept): void {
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
