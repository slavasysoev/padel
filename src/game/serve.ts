import { botBehavior } from '../config/ai.js';
import { centerX, courtWidth, netY, serviceDistance } from '../config/court.js';
import { positions, swingTime } from '../config/players.js';
import { timing } from '../config/rules.js';
import { serve } from '../config/shots.js';
import { playSound } from '../audio/effects.js';
import type { Controls } from '../input/controls.js';
import { held, tapped } from '../input/keyboard.js';
import { degreesToRadians, radiansToDegrees } from '../utils/math.js';
import { randomPick } from '../utils/random.js';
import { advanceCharge, beginCharge, chargeFraction } from './charge.js';
import { forwardOf, handSignOf, opponentOf, yFromBaseline, yFromNet } from './geometry.js';
import { resetForPoint, updatePlayer } from './players.js';
import { botPower, launchBall, type ShotPlan } from './power.js';
import { registerHit } from './rally.js';
import { ball, displayState, matchState, rallyState, requireServer, teamPlayers } from './state.js';
import type { Player, Team } from './types.js';

function homeY(team: Team, isDoubles: boolean): number {
  return yFromNet(team, isDoubles ? positions.homeFromNetDoubles : positions.homeFromNetSingles);
}

function lane(highX: boolean): number {
  return highX ? positions.laneHigh : positions.laneLow;
}

function offsetFromCenter(highX: boolean, distance: number): number {
  return centerX + (highX ? distance : -distance);
}

/** Places the players for the next serve and puts the ball in the server's hand. */
export function setupServe(): void {
  const servingTeam = matchState.servingTeam;
  const receivingTeam = opponentOf(servingTeam);
  const serverTeamPlayers = teamPlayers(servingTeam);
  const receiverTeamPlayers = teamPlayers(receivingTeam);
  const server =
    serverTeamPlayers[matchState.serverIndexByTeam[servingTeam] % serverTeamPlayers.length];
  const serverOnRight = (matchState.points[0] + matchState.points[1]) % 2 === 0;
  // Server's right side: for the bottom team it is x > center, for the top team x < center.
  const serverOnHighX = servingTeam === 0 ? serverOnRight : !serverOnRight;
  const receiverOnHighX = !serverOnHighX;
  const isDoubles = serverTeamPlayers.length > 1;

  server.x = offsetFromCenter(serverOnHighX, positions.serverFromCenter);
  server.y = yFromBaseline(servingTeam, positions.serverFromBaseline);
  server.homeX = isDoubles ? lane(serverOnHighX) : centerX;
  server.homeY = homeY(servingTeam, isDoubles);
  for (const partner of serverTeamPlayers) {
    if (partner === server) {
      continue;
    }
    partner.homeX = lane(!serverOnHighX);
    partner.homeY = homeY(servingTeam, isDoubles);
    partner.x = partner.homeX;
    partner.y = yFromNet(servingTeam, positions.serverPartnerFromNet);
  }

  const receiver =
    receiverTeamPlayers.find((player) => player.playsHighX === receiverOnHighX) ??
    receiverTeamPlayers[0];
  for (const player of receiverTeamPlayers) {
    const isReceiver = player === receiver || receiverTeamPlayers.length === 1;
    const highX = isReceiver ? receiverOnHighX : !receiverOnHighX;
    player.homeX = isDoubles ? lane(highX) : centerX;
    player.homeY = homeY(receivingTeam, isDoubles);
    if (isReceiver) {
      player.x = offsetFromCenter(highX, positions.receiverFromCenter);
      player.y = yFromBaseline(receivingTeam, positions.receiverFromBaseline);
    } else {
      player.x = lane(highX);
      player.y = yFromNet(receivingTeam, positions.receiverPartnerFromNet);
    }
  }
  for (const player of matchState.players) {
    resetForPoint(player);
  }

  rallyState.server = server;
  rallyState.serveBox = receiverOnHighX
    ? { minX: centerX, maxX: courtWidth }
    : { minX: 0, maxX: centerX };
  matchState.phase = 'serve';
  rallyState.serveElapsed = 0;
  rallyState.botServeDelay = botBehavior.serveDelay + Math.random() * botBehavior.serveDelayRandom;
  rallyState.serveAimAngle = angleTowardBox(server.x, server.y, 0);
  rallyState.lastHitTeam = servingTeam;
  rallyState.bounces = 0;
  rallyState.isServe = true;
  rallyState.netTouched = false;
  displayState.landing = null;
  ball.isOut = false;
}

/** One frame of the serve phase: the ball is tossed, the server charges and serves. */
export function updateServe(deltaTime: number): void {
  rallyState.serveElapsed += deltaTime;
  const server = requireServer();
  holdServeBall(server, rallyState.serveElapsed);
  for (const player of matchState.players) {
    updatePlayer(player, deltaTime);
  }
  if (server.controls) {
    updateHumanServe(server, server.controls, deltaTime);
  } else if (rallyState.serveElapsed > rallyState.botServeDelay) {
    botServe(server);
  }
}

function updateHumanServe(server: Player, controls: Controls, deltaTime: number): void {
  const turn = held(controls.right) - held(controls.left);
  rallyState.serveAimAngle = Math.max(
    -serve.aimMaxAngle,
    Math.min(serve.aimMaxAngle, rallyState.serveAimAngle + turn * serve.aimTurnSpeed * deltaTime),
  );
  if (!server.isCharging) {
    if (rallyState.serveElapsed > timing.serveInputDelay && tapped(controls.hitOrLob)) {
      beginCharge(server, false);
    }
  } else if (advanceCharge(server, controls.hitOrLob, deltaTime)) {
    // Serve on key release or at full charge.
    server.isCharging = false;
    doServe(server, chargeFraction(server), serve.humanError);
  }
}

/** Ball in the server's hand, tossed up. */
function holdServeBall(server: Player, serveTime: number): void {
  ball.x = server.x + handSignOf(server) * serve.holdSide;
  ball.y = server.y + forwardOf(server.team) * serve.holdFront;
  ball.z =
    serve.tossBase + Math.abs(Math.sin(serveTime * serve.tossFrequency)) * serve.tossAmplitude;
  ball.velocityX = 0;
  ball.velocityY = 0;
  ball.velocityZ = 0;
  ball.spin = 0;
}

/** Aim angle from (fromX, fromY) toward the middle of the service box, shifted along x by offsetX. */
function angleTowardBox(fromX: number, fromY: number, offsetX: number): number {
  const server = requireServer();
  const boxCenter = (rallyState.serveBox.minX + rallyState.serveBox.maxX) / 2;
  const boxMiddleY = netY + (forwardOf(server.team) * serviceDistance) / 2;
  return radiansToDegrees(
    Math.atan2(boxCenter + offsetX - fromX, (boxMiddleY - fromY) * forwardOf(server.team)),
  );
}

/** The serve as aimed now: from the ball at contact height along the aim angle. */
export function servePlan(): ShotPlan {
  const server = requireServer();
  const angle = degreesToRadians(rallyState.serveAimAngle);
  return {
    from: { ...ball, z: serve.height },
    team: server.team,
    aimX: ball.x + Math.sin(angle) * serve.aimLineLength,
    aimY: ball.y + forwardOf(server.team) * Math.cos(angle) * serve.aimLineLength,
    trajectory: serve.trajectory,
  };
}

function botServe(server: Player): void {
  rallyState.serveAimAngle = angleTowardBox(ball.x, ball.y, randomPick(serve.botAims));
  const depth = serve.botDepthMin + Math.random() * serve.botDepthRandom;
  const error = serve.botErrorBase + server.aimError * serve.botErrorPerSkill;
  doServe(server, botPower(servePlan(), depth, server.aimError), error);
}

function doServe(server: Player, power: number, error: number): void {
  const plan = servePlan();
  ball.z = serve.height;
  launchBall(ball, plan, power, error);
  ball.isOut = false;
  server.swingRemaining = swingTime;
  server.swingIsLob = false;
  server.swingHasHit = true;
  matchState.phase = 'rally';
  registerHit(server.team, true);
  playSound('hit');
}
