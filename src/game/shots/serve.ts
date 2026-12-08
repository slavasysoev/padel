import { botBehavior, botTraits, serveRepetition, weakness } from '../../config/bots.js';
import { centerX, courtLength, courtWidth, netY, serviceDistance } from '../../config/court.js';
import {
  ballPickup,
  highFive,
  positions,
  serveWalk,
  swingRemainingAfterContact,
  wallMargin,
} from '../../config/players.js';
import { timing } from '../../config/rules.js';
import { serve } from '../../config/shots.js';
import { SoundName } from '../../config/sounds.js';
import { playSound } from '../../audio/effects.js';
import type { Controls } from '../../input/controls.js';
import { held, tapped } from '../../input/keyboard.js';
import {
  clamp,
  degreesToRadians,
  linearInterpolation,
  radiansToDegrees,
} from '../../utils/math.js';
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
} from '../state.js';
import { learnHabit } from '../players/shotChoice.js';
import { distrustedOf, nervesScale } from '../players/trust.js';
import { weaknessTo } from '../players/weaknesses.js';
import {
  type Challenge,
  ExtraChallenge,
  ImpactKind,
  Phase,
  ServeKind,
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
  // The second ball of a serve is in the pocket; the first one of the match is brought along.
  const isPickedUp = matchState.faults === 0 && matchState.phase !== Phase.Intro;
  const from = {
    x: clamp(ball.x, wallMargin, courtWidth - wallMargin),
    y: clamp(ball.y, wallMargin, courtLength - wallMargin),
  };
  prepareServe();
  rallyState.ballPickup = isPickedUp ? { from, elapsed: null } : null;
  rallyState.highFive = isHighFive ? planHighFive() : null;
  rallyState.walkElapsed = 0;
  matchState.phase = Phase.Walk;
}

/** One frame of the walk to the places; `isSkipped` — don't wait for the players. */
export function updateWalk(deltaTime: number, isSkipped: boolean): void {
  rallyState.walkElapsed += deltaTime;
  for (const player of matchState.players) {
    updatePlayer(player, deltaTime);
  }
  placeServeBall(requireServer(), serve.holdZ);
  if (isSkipped) {
    startServe();
    return;
  }
  if (rallyState.highFive) {
    updateHighFive(deltaTime);
    return;
  }
  const isPickedUp = updatePickup(deltaTime);
  if (isPickedUp && isWalkOver(rallyState.servePlaces)) {
    startServe();
  }
}

/** The ball rolls to the server's place and is scooped up off the floor; returns whether it has been. */
function updatePickup(deltaTime: number): boolean {
  const pickup = rallyState.ballPickup;
  const server = requireServer();
  const place = rallyState.servePlaces.get(server);
  if (!pickup || !place) {
    return true;
  }
  const rolled = Math.min(1, rallyState.walkElapsed / ballPickup.rollTime);
  // Slowing down as it comes.
  const way = 1 - (1 - rolled) ** 2;
  const aside = handSignOf(server) * ballPickup.aside;
  ball.x = linearInterpolation(pickup.from.x, place.x + aside, way);
  ball.y = linearInterpolation(pickup.from.y, place.y, way);
  ball.z = 0;
  if (pickup.elapsed !== null) {
    pickup.elapsed += deltaTime;
    // Up with the racket and over to the free hand in the second half.
    const raised = clamp((2 * pickup.elapsed) / ballPickup.time - 1, 0, 1);
    ball.x = linearInterpolation(place.x + aside, place.x - aside, raised);
    ball.z = serve.holdZ * Math.sqrt(raised);
    if (pickup.elapsed >= ballPickup.time) {
      rallyState.ballPickup = null;
    }
  } else if (rolled === 1 && isWalkOver(new Map([[server, place]]))) {
    pickup.elapsed = 0;
  }
  return rallyState.ballPickup === null;
}

function isWalkOver(places: typeof rallyState.servePlaces): boolean {
  const haveArrived = [...places].every(
    ([player, place]) => distanceFrom(player, place.x, place.y) < serveWalk.arriveDistance,
  );
  return haveArrived || rallyState.walkElapsed >= serveWalk.maxTime;
}

/**
 * Each pair meets side by side across the court, midway between them, unless one distrusts the
 * other; null — nobody meets.
 */
function planHighFive(): typeof rallyState.highFive {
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
  const meeting = rallyState.highFive;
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
    rallyState.highFive = null;
    rallyState.walkElapsed = 0;
  }
}

function clap(spots: typeof rallyState.servePlaces): void {
  for (const team of teams) {
    const pair = teamPlayers(team).filter((player) => spots.has(player));
    if (pair.length === 2) {
      const [first, second] = pair;
      displayState.impacts.push({
        kind: ImpactKind.HighFive,
        x: (first.x + second.x) / 2,
        y: (first.y + second.y) / 2,
        z: highFive.contactZ,
      });
    }
  }
  playSound(SoundName.HighFive);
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

  const places = rallyState.servePlaces;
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

  rallyState.server = server;
  if (isReceiverOnHighX) {
    rallyState.serveBox = { minX: centerX, maxX: courtWidth };
  } else {
    rallyState.serveBox = { minX: 0, maxX: centerX };
  }
  rallyState.lastHitTeam = servingTeam;
  rallyState.bounces = 0;
  rallyState.isServe = true;
  rallyState.isNetTouched = false;
  ball.isOut = false;
}

function startServe(): void {
  const server = requireServer();
  rallyState.highFive = null;
  rallyState.ballPickup = null;
  for (const [player, place] of rallyState.servePlaces) {
    Object.assign(player, place, { velocityX: 0, velocityY: 0, isMoving: false });
  }
  matchState.phase = Phase.Serve;
  rallyState.serveElapsed = 0;
  rallyState.serveKind = ServeKind.Flat;
  rallyState.serveRelease = null;
  rallyState.botServeDelay = botBehavior.serveDelay + Math.random() * botBehavior.serveDelayRandom;
  rallyState.serveAimAngle = angleTowardBox(server.x, server.y, 0);
  rallyState.serveChallenges = [];
  rallyState.serveTurnElapsed = 0;
}

/**
 * One frame of the serve phase: the server bounces the ball, charges and releases;
 * the dropped ball bounces and is struck below the waist, as the padel rules require.
 */
export function updateServe(deltaTime: number): void {
  rallyState.serveElapsed += deltaTime;
  const server = requireServer();
  const release = rallyState.serveRelease;
  if (release) {
    release.elapsed += deltaTime;
    placeServeBall(server, droppedBallZ(release.elapsed));
  } else {
    placeServeBall(server, server.isCharging ? serve.holdZ : bouncedBallZ(rallyState.serveElapsed));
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
  } else if (rallyState.serveElapsed > rallyState.botServeDelay) {
    botServe(server);
  }
}

function updateHumanServe(server: Player, controls: Controls, deltaTime: number): void {
  const turn = held(controls.right) - held(controls.left);
  rallyState.serveTurnElapsed = turn === 0 ? 0 : rallyState.serveTurnElapsed + deltaTime;
  const step = turn * serveTurnSpeed(rallyState.serveTurnElapsed) * deltaTime;
  rallyState.serveAimAngle = Math.max(
    -serve.aimMaxAngle,
    Math.min(serve.aimMaxAngle, rallyState.serveAimAngle + step),
  );
  rallyState.serveKind = humanServeKind(controls);
  if (!server.isCharging) {
    if (rallyState.serveElapsed > timing.serveInputDelay && tapped(controls.hitOrLob)) {
      beginCharge(server, false);
    }
  } else if (advanceCharge(server, controls.hitOrLob, deltaTime)) {
    // Release on key release or at full charge.
    server.isCharging = false;
    releaseServe(chargeFraction(server), serve.humanError);
  }
}

/** Slice held — a sliced serve; up — a kicked one. */
export function humanServeKind(controls: Controls): ServeKind {
  if (held(controls.slice)) {
    return ServeKind.Slice;
  }
  return held(controls.up) ? ServeKind.Kick : ServeKind.Flat;
}

/** Serve aim turn speed, deg/s, once left/right has been held `heldTime` s: a tap nudges, a hold sweeps. */
export function serveTurnSpeed(heldTime: number): number {
  const share = Math.min(1, heldTime / serve.aimTurnRampTime);
  return serve.aimTurnSpeedStart + (serve.aimTurnSpeed - serve.aimTurnSpeedStart) * share;
}

/** The ball beside the server at height z, not flying. */
function placeServeBall(server: Player, z: number): void {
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
    trajectory: serve.kinds[rallyState.serveKind].trajectory,
  };
}

function isBoxOnHighX(): boolean {
  return rallyState.serveBox.maxX > centerX;
}

function serveReceiver(server: Player): Player {
  const receivers = teamPlayers(opponentOf(server.team));
  return playerOnSide(receivers, isBoxOnHighX());
}

/** Picks one by its usual weight, more often what the receiver is weak to, less what the server repeats. */
function pickServe<T extends ServeOption>(
  server: Player,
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

function botServe(server: Player): void {
  const chances = botBehavior.serveChances[matchState.faults === 0 ? 'first' : 'second'];
  const { serveSlice, serveKick } = botTraits[server.botStyle];
  const liking = { flat: 1, slice: serveSlice, kick: serveKick };
  const kind = pickServe(
    server,
    serveKindOptions,
    (option) => chances[option.kind] * liking[option.kind],
  );
  const aim = pickServe(server, serveAimOptions, () => 1);
  rallyState.serveKind = kind.kind;
  rallyState.serveChallenges = [kind.trait, aim.trait];
  const offsetX = isBoxOnHighX() ? aim.offset : -aim.offset;
  rallyState.serveAimAngle = angleTowardBox(ball.x, ball.y, offsetX);
  const depth = serve.botDepthMin + Math.random() * serve.botDepthRandom;
  const error =
    (serve.botErrorBase + server.aimError * serve.botErrorPerSkill) * nervesScale(server);
  releaseServe(botPower(servePlan(), depth, server.aimError), error);
}

/** The server lets the ball drop; the aim and the kind are fixed from now on. */
function releaseServe(power: number, error: number): void {
  const { errorScale } = serve.kinds[rallyState.serveKind];
  rallyState.serveRelease = { power, error: error * errorScale, elapsed: 0 };
}

function doServe(server: Player, power: number, error: number): void {
  const plan = servePlan();
  ball.z = serve.height;
  launchBall(ball, plan, power, error);
  ball.isOut = false;
  // Shown from the contact on.
  server.swingRemaining = swingRemainingAfterContact;
  server.contactZ = serve.height;
  server.swingIsLob = false;
  server.swingStyle = serveStyles[rallyState.serveKind];
  rallyState.lastShotStyle = server.swingStyle;
  server.swingHasHit = true;
  matchState.phase = Phase.Rally;
  registerHit(server.team, true, server);
  rallyState.challenges = rallyState.serveChallenges;
  displayState.impacts.push({ kind: ImpactKind.Hit, x: ball.x, y: ball.y, z: ball.z });
  playSound(SoundName.Hit);
}
