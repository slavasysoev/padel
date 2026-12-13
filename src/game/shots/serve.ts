import { cueSound } from '../sounds.js';
import { botBehavior, botTraits, serveRepetition, weakness } from '../../config/bots.js';
import { centerX, courtWidth, netY, serviceDistance } from '../../config/court.js';
import {
  highFive,
  positions,
  serveWalk,
  swingRemainingAfterContact,
  wallMargin,
} from '../../config/players.js';
import { timing } from '../../config/rules.js';
import { serve } from '../../config/shots.js';
import { SoundName } from '../../config/sounds.js';
import type { Controls } from '../../input/controls.js';
import { held, tapped } from '../../input/keyboard.js';
import { clamp, degreesToRadians, radiansToDegrees } from '../../utils/math.js';
import { pickByWeight } from '../../utils/random.js';
import { advanceCharge, beginCharge, chargeFraction } from './charge.js';
import { resetFormations } from '../players/formation.js';
import {
  distanceFrom,
  forwardOf,
  handSignOf,
  opponentOf,
  teams,
  yFromBaseline,
  yFromNet,
} from '../geometry.js';
import { resetAbilitiesForPoint } from '../abilities/abilities.js';
import { replaceBrokenGlass } from '../ball/glass.js';
import { playerOnSide, resetForPoint, updatePlayer } from '../players/players.js';
import { botPower, launchBall, type ShotPlan } from '../ball/power.js';
import { registerHit } from '../rules/rally.js';
import {
  ball,
  displayState,
  matchState,
  rallyState,
  requireServer,
  teamPlayers,
  serveState,
} from '../state.js';
import { learnHabit } from '../players/shotChoice.js';
import { distrustedOf, nervesScale } from '../players/trust.js';
import { weaknessTo } from '../players/weaknesses.js';
import {
  type Challenge,
  ExtraChallenge,
  type BotPlayer,
  type HumanPlayer,
  GameEventKind,
  Phase,
  ServeKind,
  StrokeKind,
  SwingStyle,
  type Player,
  Team,
} from '../types.js';
import type { Position } from '../../utils/geometry.js';

const serveStyles: Record<ServeKind, SwingStyle> = {
  [ServeKind.Flat]: SwingStyle.Serve,
  [ServeKind.Slice]: SwingStyle.ServeSlice,
  [ServeKind.Kick]: SwingStyle.ServeKick,
};

type ServeOption = { trait: Challenge };
const serveKindOptions = [
  { kind: ServeKind.Flat, trait: ExtraChallenge.ServeFlat },
  { kind: ServeKind.Slice, trait: 'serveSlice' },
  { kind: ServeKind.Kick, trait: 'serveKick' },
] as const;
const serveAimOptions = [
  { offset: serve.botAims.serveCenter, trait: ExtraChallenge.ServeCenter },
  { offset: serve.botAims.serveBody, trait: ExtraChallenge.ServeBody },
  { offset: serve.botAims.serveWide, trait: ExtraChallenge.ServeWide },
] as const;

function homeY(team: Team, isDoubles: boolean): number {
  return yFromNet(team, isDoubles ? positions.homeFromNetDoubles : positions.homeFromNetSingles);
}

function lane(isHighX: boolean): number {
  return isHighX ? positions.laneHigh : positions.laneLow;
}

function offsetFromCenter(isHighX: boolean, distance: number): number {
  return centerX + (isHighX ? distance : -distance);
}

/** Puts the players in their places for the next serve and the ball in the server's hand. */
export function setupServe(): void {
  prepareServe();
  startServe();
}

/**
 * The players set off to their places for the next serve; it starts once they are there. With
 * `isHighFive` the partners meet and high-five on the way.
 */
export function walkToServe(isHighFive = false): void {
  prepareServe();
  serveState.highFive = isHighFive ? planHighFive() : null;
  serveState.walkElapsed = 0;
  matchState.phase = Phase.Walk;
}

/** One frame of the walk to the places; `isSkipped` — don't wait for the players. */
export function updateWalk(deltaTime: number, isSkipped: boolean): void {
  serveState.walkElapsed += deltaTime;
  for (const player of matchState.players) {
    updatePlayer(player, deltaTime);
  }
  placeServeBall(requireServer(), serve.holdZ);
  if (isSkipped) {
    startServe();
    return;
  }
  if (serveState.highFive) {
    updateHighFive(deltaTime);
    return;
  }
  if (isWalkOver(serveState.servePlaces)) {
    startServe();
  }
}

function isWalkOver(places: typeof serveState.servePlaces): boolean {
  const haveArrived = [...places].every(
    ([player, place]) => distanceFrom(player, place.x, place.y) < serveWalk.arriveDistance,
  );
  return haveArrived || serveState.walkElapsed >= serveWalk.maxTime;
}

/**
 * Each pair meets side by side across the court, midway between them, unless one distrusts the
 * other; null — nobody meets.
 */
function planHighFive(): typeof serveState.highFive {
  const spots = new Map<Player, Position>();
  const halfApart = highFive.distance / 2;
  const margin = wallMargin + halfApart;
  for (const team of teams) {
    const pair = teamPlayers(team).sort((first, second) => first.x - second.x);
    if (pair.length < 2 || distrustedOf(pair)) {
      continue;
    }
    const [low, high] = pair;
    const x = clamp((low.x + high.x) / 2, margin, courtWidth - margin);
    const y = (low.y + high.y) / 2;
    spots.set(low, { x: x - halfApart, y });
    spots.set(high, { x: x + halfApart, y });
  }
  return spots.size > 0 ? { spots, clapElapsed: null } : null;
}

/** The hands clap once everyone is there; after a moment the walk to the places begins anew. */
function updateHighFive(deltaTime: number): void {
  const meeting = serveState.highFive;
  if (!meeting) {
    return;
  }
  if (meeting.clapElapsed === null) {
    if (isWalkOver(meeting.spots)) {
      meeting.clapElapsed = 0;
      clap(meeting.spots);
    }
    return;
  }
  meeting.clapElapsed += deltaTime;
  if (meeting.clapElapsed >= highFive.holdTime) {
    serveState.highFive = null;
    serveState.walkElapsed = 0;
  }
}

function clap(spots: typeof serveState.servePlaces): void {
  for (const team of teams) {
    const pair = teamPlayers(team).filter((player) => spots.has(player));
    if (pair.length === 2) {
      const [first, second] = pair;
      displayState.events.push({
        kind: GameEventKind.HighFive,
        x: (first.x + second.x) / 2,
        y: (first.y + second.y) / 2,
        z: highFive.contactZ,
      });
    }
  }
  cueSound(SoundName.HighFive);
}

/** Who serves and receives, and where everyone is to stand. */
function prepareServe(): void {
  const servingTeam = matchState.servingTeam;
  const receivingTeam = opponentOf(servingTeam);
  const serverTeamPlayers = teamPlayers(servingTeam);
  const receiverTeamPlayers = teamPlayers(receivingTeam);
  const server =
    serverTeamPlayers[matchState.serverIndexByTeam[servingTeam] % serverTeamPlayers.length];
  const isServerOnRight =
    (matchState.points[Team.First] + matchState.points[Team.Second]) % 2 === 0;
  // Server's right side: for the bottom team it is x > center, for the top team x < center.
  const isServerOnHighX = servingTeam === Team.First ? isServerOnRight : !isServerOnRight;
  const isReceiverOnHighX = !isServerOnHighX;
  const isDoubles = serverTeamPlayers.length > 1;

  const places = serveState.servePlaces;
  places.clear();
  places.set(server, {
    x: offsetFromCenter(isServerOnHighX, positions.serverFromCenter),
    y: yFromBaseline(servingTeam, positions.serverFromBaseline),
  });
  server.homeX = isDoubles ? lane(isServerOnHighX) : centerX;
  server.homeY = homeY(servingTeam, isDoubles);
  for (const partner of serverTeamPlayers) {
    if (partner === server) {
      continue;
    }
    partner.homeX = lane(!isServerOnHighX);
    partner.homeY = homeY(servingTeam, isDoubles);
    places.set(partner, {
      x: partner.homeX,
      y: yFromNet(servingTeam, positions.serverPartnerFromNet),
    });
  }

  const receiver =
    receiverTeamPlayers.find((player) => player.playsHighX === isReceiverOnHighX) ??
    receiverTeamPlayers[0];
  for (const player of receiverTeamPlayers) {
    const isReceiver = player === receiver || receiverTeamPlayers.length === 1;
    const isHighX = isReceiver ? isReceiverOnHighX : !isReceiverOnHighX;
    player.homeX = isDoubles ? lane(isHighX) : centerX;
    player.homeY = homeY(receivingTeam, isDoubles);
    if (isReceiver) {
      places.set(player, {
        x: offsetFromCenter(isHighX, positions.receiverFromCenter),
        y: yFromBaseline(receivingTeam, positions.receiverFromBaseline),
      });
    } else {
      places.set(player, {
        x: lane(isHighX),
        y: yFromNet(receivingTeam, positions.receiverPartnerFromNet),
      });
    }
  }
  for (const player of matchState.players) {
    resetForPoint(player);
  }
  replaceBrokenGlass();
  resetAbilitiesForPoint();
  resetFormations();

  serveState.server = server;
  if (isReceiverOnHighX) {
    serveState.serveBox = { minX: centerX, maxX: courtWidth };
  } else {
    serveState.serveBox = { minX: 0, maxX: centerX };
  }
  rallyState.lastHitTeam = servingTeam;
  rallyState.bounces = 0;
  rallyState.isServe = true;
  rallyState.isNetTouched = false;
  ball.isOut = false;
}

function startServe(): void {
  const server = requireServer();
  serveState.highFive = null;
  for (const [player, place] of serveState.servePlaces) {
    Object.assign(player, place, { velocityX: 0, velocityY: 0, isMoving: false });
  }
  matchState.phase = Phase.Serve;
  serveState.serveElapsed = 0;
  serveState.serveKind = ServeKind.Flat;
  serveState.serveRelease = null;
  serveState.botServeDelay = botBehavior.serveDelay + Math.random() * botBehavior.serveDelayRandom;
  serveState.serveAimAngle = angleTowardBox(server.x, server.y, 0);
  serveState.serveChallenges = [];
  serveState.serveTurnElapsed = 0;
}

/**
 * One frame of the serve phase: the server bounces the ball, charges and releases;
 * the dropped ball bounces and is struck below the waist, as the padel rules require.
 */
export function updateServe(deltaTime: number): void {
  serveState.serveElapsed += deltaTime;
  const server = requireServer();
  const release = serveState.serveRelease;
  if (release) {
    release.elapsed += deltaTime;
    placeServeBall(server, droppedBallZ(release.elapsed));
  } else {
    placeServeBall(server, server.isCharging ? serve.holdZ : bouncedBallZ(serveState.serveElapsed));
  }
  for (const player of matchState.players) {
    updatePlayer(player, deltaTime);
  }
  if (release) {
    if (release.elapsed >= serve.dropTime + serve.riseTime) {
      doServe(server, release.power, release.error);
    }
  } else if (server.controls) {
    updateHumanServe(server, server.controls, deltaTime);
  } else if (serveState.serveElapsed > serveState.botServeDelay) {
    botServe(server);
  }
}

function updateHumanServe(server: HumanPlayer, controls: Controls, deltaTime: number): void {
  const turn = held(controls.right) - held(controls.left);
  serveState.serveTurnElapsed = turn === 0 ? 0 : serveState.serveTurnElapsed + deltaTime;
  const step = turn * serveTurnSpeed(serveState.serveTurnElapsed) * deltaTime;
  serveState.serveAimAngle = Math.max(
    -serve.aimMaxAngle,
    Math.min(serve.aimMaxAngle, serveState.serveAimAngle + step),
  );
  if (!server.isCharging) {
    if (serveState.serveElapsed > timing.serveInputDelay && tapped(controls.strokes)) {
      serveState.serveKind = humanServeKind(controls);
      beginCharge(server, StrokeKind.Drive);
    }
  } else if (advanceCharge(server, controls.strokes, deltaTime)) {
    // Release on key release or at full charge.
    server.isCharging = false;
    releaseServe(chargeFraction(server), serve.humanError);
  }
}

/** The serve of the stroke key pressed: the slice key — a sliced serve; the lob key — a kicked one. */
export function humanServeKind(controls: Controls): ServeKind {
  if (tapped(controls.hit)) {
    return ServeKind.Flat;
  }
  if (tapped(controls.slice)) {
    return ServeKind.Slice;
  }
  return tapped(controls.lob) ? ServeKind.Kick : ServeKind.Flat;
}

/** Serve aim turn speed, deg/s, once left/right has been held `heldTime` s: a tap nudges, a hold sweeps. */
export function serveTurnSpeed(heldTime: number): number {
  const share = Math.min(1, heldTime / serve.aimTurnRampTime);
  return serve.aimTurnSpeedStart + (serve.aimTurnSpeed - serve.aimTurnSpeedStart) * share;
}

/** The ball beside the server (or a training feeder) at height z, not flying. */
export function placeServeBall(server: Player, z: number): void {
  ball.x = server.x + handSignOf(server) * serve.holdSide;
  ball.y = server.y + forwardOf(server.team) * serve.holdFront;
  ball.z = z;
  ball.velocityX = 0;
  ball.velocityY = 0;
  ball.velocityZ = 0;
  ball.spin = 0;
}

/** The server bouncing the ball off the floor while waiting. */
function bouncedBallZ(serveElapsed: number): number {
  return Math.abs(Math.sin(serveElapsed * serve.tossFrequency)) * serve.tossAmplitude;
}

/** The released ball: falls from the hip to the floor, then rises to the contact height. */
export function droppedBallZ(elapsed: number): number {
  if (elapsed < serve.dropTime) {
    const fall = elapsed / serve.dropTime;
    return serve.holdZ * (1 - fall * fall);
  }
  const rise = 1 - Math.min(1, (elapsed - serve.dropTime) / serve.riseTime);
  return serve.height * (1 - rise * rise);
}

/** Aim angle from (fromX, fromY) toward the middle of the service box, shifted along x by offsetX. */
function angleTowardBox(fromX: number, fromY: number, offsetX: number): number {
  const server = requireServer();
  const boxCenter = (serveState.serveBox.minX + serveState.serveBox.maxX) / 2;
  const boxMiddleY = netY + (forwardOf(server.team) * serviceDistance) / 2;
  return radiansToDegrees(
    Math.atan2(boxCenter + offsetX - fromX, (boxMiddleY - fromY) * forwardOf(server.team)),
  );
}

/** The serve as aimed now: from the ball at contact height along the aim angle. */
export function servePlan(): ShotPlan {
  const server = requireServer();
  const angle = degreesToRadians(serveState.serveAimAngle);
  return {
    from: { ...ball, z: serve.height },
    team: server.team,
    aimX: ball.x + Math.sin(angle) * serve.aimLineLength,
    aimY: ball.y + forwardOf(server.team) * Math.cos(angle) * serve.aimLineLength,
    trajectory: serve.kinds[serveState.serveKind].trajectory,
  };
}

function isBoxOnHighX(): boolean {
  return serveState.serveBox.maxX > centerX;
}

function serveReceiver(server: Player): Player {
  const receivers = teamPlayers(opponentOf(server.team));
  return playerOnSide(receivers, isBoxOnHighX());
}

/** Picks one by its usual weight, more often what the receiver is weak to, less what the server repeats. */
function pickServe<T extends ServeOption>(
  server: BotPlayer,
  options: readonly T[],
  usualWeightOf: (option: T) => number,
): T {
  const receiver = serveReceiver(server);
  const picked = pickByWeight(
    options,
    (option) =>
      usualWeightOf(option) *
      (1 + weaknessTo(receiver, option.trait) * weakness.serveScale) *
      (1 - (server.shotHabits[option.trait] ?? 0) * serveRepetition),
  );
  learnHabit(server, picked, options);
  return picked;
}

function botServe(server: BotPlayer): void {
  const chances = botBehavior.serveChances[matchState.faults === 0 ? 'first' : 'second'];
  const { serveSlice, serveKick } = botTraits[server.botStyle];
  const liking = { flat: 1, slice: serveSlice, kick: serveKick };
  const kind = pickServe(
    server,
    serveKindOptions,
    (option) => chances[option.kind] * liking[option.kind],
  );
  const aim = pickServe(server, serveAimOptions, () => 1);
  serveState.serveKind = kind.kind;
  serveState.serveChallenges = [kind.trait, aim.trait];
  const offsetX = isBoxOnHighX() ? aim.offset : -aim.offset;
  serveState.serveAimAngle = angleTowardBox(ball.x, ball.y, offsetX);
  const depth = serve.botDepthMin + Math.random() * serve.botDepthRandom;
  const error =
    (serve.botErrorBase + server.aimError * serve.botErrorPerSkill) * nervesScale(server);
  releaseServe(botPower(servePlan(), depth, server.aimError), error);
}

/** The server lets the ball drop; the aim and the kind are fixed from now on. */
function releaseServe(power: number, error: number): void {
  const { errorScale } = serve.kinds[serveState.serveKind];
  serveState.serveRelease = { power, error: error * errorScale, elapsed: 0 };
}

function doServe(server: Player, power: number, error: number): void {
  const plan = servePlan();
  ball.z = serve.height;
  launchBall(ball, plan, power, error);
  ball.isOut = false;
  // Shown from the contact on.
  server.swingRemaining = swingRemainingAfterContact;
  server.contactZ = serve.height;
  server.swingStyle = serveStyles[serveState.serveKind];
  rallyState.lastShotStyle = server.swingStyle;
  server.swingHasHit = true;
  matchState.phase = Phase.Rally;
  registerHit(server.team, true, server);
  rallyState.challenges = serveState.serveChallenges;
  displayState.events.push({ kind: GameEventKind.Hit, x: ball.x, y: ball.y, z: ball.z });
  cueSound(SoundName.Hit);
}
