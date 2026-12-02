import { botBehavior } from '../config/ai.js';
import { centerX, courtWidth, netY } from '../config/court.js';
import { positions, swingTime } from '../config/players.js';
import { timing } from '../config/rules.js';
import { powerSpec, serve } from '../config/shots.js';
import { playSound } from '../audio/effects.js';
import type { Controls } from '../input/controls.js';
import { held, tapped } from '../input/keyboard.js';
import { normalNoise, randomPick } from '../utils/random.js';
import { advanceCharge, beginCharge, chargeFraction } from './charge.js';
import { forwardOf, handSignOf, opponentOf, yFromBaseline, yFromNet } from './geometry.js';
import { solveShot } from './physics.js';
import { resetForPoint, updatePlayer } from './players.js';
import { powerErrorScale, powerSpeedScale } from './power.js';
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
    doServe(powerSpec.botMin + Math.random() * powerSpec.botRandom);
  }
}

function updateHumanServe(server: Player, controls: Controls, deltaTime: number): void {
  if (!server.isCharging) {
    if (rallyState.serveElapsed > timing.serveInputDelay && tapped(controls.hitOrLob)) {
      beginCharge(server, false);
    }
  } else if (advanceCharge(server, controls.hitOrLob, deltaTime)) {
    // Serve on key release or at full charge.
    server.isCharging = false;
    doServe(chargeFraction(server));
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
}

function doServe(power: number): void {
  const server = requireServer();
  let aim: number;
  let error: number;
  if (server.controls) {
    aim = held(server.controls.right) - held(server.controls.left);
    error = serve.humanError;
  } else {
    aim = randomPick(serve.botAims);
    error = serve.botErrorBase + server.aimError * serve.botErrorPerSkill;
  }
  const boxCenter = (rallyState.serveBox.minX + rallyState.serveBox.maxX) / 2;
  error *= powerErrorScale(power);
  const targetX = boxCenter + aim * serve.aimSpread + normalNoise() * error;
  const targetY =
    netY +
    forwardOf(server.team) * (serve.depthMin + Math.random() * serve.depthRandom) +
    normalNoise() * error;
  ball.z = serve.height;
  const velocity = solveShot(
    ball,
    targetX,
    targetY,
    serve.speed * powerSpeedScale(power),
    serve.netClearance,
  );
  ball.velocityX = velocity.velocityX;
  ball.velocityY = velocity.velocityY;
  ball.velocityZ = velocity.velocityZ + normalNoise() * error * serve.liftNoise;
  ball.isOut = false;
  server.swingRemaining = swingTime;
  server.swingIsLob = false;
  server.swingHasHit = true;
  matchState.phase = 'rally';
  registerHit(server.team, true);
  playSound('hit');
}
