// Partners in each other's way: their bodies can't pass through each other, running into each
// other they bump, and a racket meeting the ball clips a partner standing too close. A dive into
// the partner knocks them down, and the bodies may end up one on the other.
import { cueSound } from '../sounds.js';
import { bump, dive, knockDown } from '../../config/players.js';
import { SoundName } from '../../config/sounds.js';
import { directionTo, nearestOnSegment, type Segment } from '../../utils/geometry.js';
import { linearInterpolation } from '../../utils/math.js';
import { distanceFrom, teams } from '../geometry.js';
import { bodyOf, isDown } from './fall.js';
import { helperOf } from './pairMoments.js';
import { clampToHalf, partnerOf } from './players.js';
import { shout } from '../rules/rally.js';
import { displayState, teamPlayers } from '../state.js';
import { GameEventKind, type Player } from '../types.js';

/** What a player shouts knocking into the partner. */
export const bumpShout = 'PERDON!';

/**
 * Partners closer than `bump.bodyDistance` are pushed apart and stop running into each other;
 * ran into each other fast, they both stagger. With one of them down, see `meetFallen`.
 */
export function separatePartners(deltaTime: number): void {
  for (const team of teams) {
    const pair = teamPlayers(team);
    if (pair.length < 2) {
      continue;
    }
    const [first, second] = pair;
    if (isDown(first) || isDown(second)) {
      meetFallen(first, second, deltaTime);
      continue;
    }
    const { x: normalX, y: normalY, distance } = directionTo(first, second);
    if (distance >= bump.bodyDistance) {
      continue;
    }
    const push = (bump.bodyDistance - distance) / 2;
    const firstBefore = { x: first.x, y: first.y };
    const secondBefore = { x: second.x, y: second.y };
    first.x -= normalX * push;
    first.y -= normalY * push;
    second.x += normalX * push;
    second.y += normalY * push;
    clampToHalf(first, firstBefore);
    clampToHalf(second, secondBefore);
    const { culprit, other, closingSpeed } = stopClosing(first, second);
    if (closingSpeed > bump.minSpeed) {
      culprit.bumpRemaining = bump.staggerTime;
      other.bumpRemaining = bump.staggerTime;
      knock(culprit, other);
    }
  }
}

/** Partners stop running into each other; returns how fast they did, m/s, and who did it faster. */
function stopClosing(
  first: Player,
  second: Player,
): { culprit: Player; other: Player; closingSpeed: number } {
  const { x: normalX, y: normalY } = directionTo(first, second);
  // How fast each runs toward the other.
  const firstToward = first.velocityX * normalX + first.velocityY * normalY;
  const secondToward = -(second.velocityX * normalX + second.velocityY * normalY);
  const closingSpeed = firstToward + secondToward;
  const halfClosing = Math.max(0, closingSpeed) / 2;
  first.velocityX -= normalX * halfClosing;
  first.velocityY -= normalY * halfClosing;
  second.velocityX += normalX * halfClosing;
  second.velocityY += normalY * halfClosing;
  const [culprit, other] = firstToward > secondToward ? [first, second] : [second, first];
  return { culprit, other, closingSpeed };
}

/** One of the partners is down: the other is knocked down too, lands on them or, unless helping, is kept off them. */
function meetFallen(first: Player, second: Player, deltaTime: number): void {
  if (first.lieRemaining > 0 && second.lieRemaining > 0) {
    pileUp(first, second);
  }
  const areDiving = first.diveRemaining > 0 && second.diveRemaining > 0;
  if (areDiving && distanceFrom(first, second.x, second.y) < knockDown.diversDistance) {
    const { culprit, other, closingSpeed } = stopClosing(first, second);
    if (closingSpeed > bump.minSpeed) {
      knock(culprit, other);
    }
  }
  for (const [player, partner] of [
    [first, second],
    [second, first],
  ]) {
    if (player.diveRemaining > 0 && !isDown(partner)) {
      diveInto(player, partner);
    } else if (player.lieRemaining > 0 && canStepOff(partner) && helperOf(player) !== partner) {
      keepOff(partner, player, deltaTime);
    }
  }
}

/** On the feet, or getting up from on top of the partner. */
function canStepOff(player: Player): boolean {
  return !isDown(player) || (player.isOnPartner && isRising(player));
}

function isRising(player: Player): boolean {
  return player.lieRemaining > 0 && player.lieRemaining < dive.riseTime;
}

/** A diver flying into the partner fast enough takes them off their feet. */
function diveInto(diver: Player, partner: Player): void {
  const nearest = nearestOnSegment(bodyOf(diver), partner);
  if (distanceFrom(partner, nearest.x, nearest.y) >= bump.bodyDistance) {
    return;
  }
  const toward = directionTo(diver, partner);
  const closingSpeed =
    (diver.velocityX - partner.velocityX) * toward.x +
    (diver.velocityY - partner.velocityY) * toward.y;
  if (closingSpeed <= bump.minSpeed) {
    return;
  }
  Object.assign(partner, {
    lieRemaining: knockDown.lieTime,
    lieElapsed: 0,
    isKnockedDown: true,
    isOnPartner: false,
    fallDirectionX: diver.fallDirectionX,
    fallDirectionY: diver.fallDirectionY,
    velocityX: diver.fallDirectionX * knockDown.speed,
    velocityY: diver.fallDirectionY * knockDown.speed,
    swingRemaining: 0,
    isCharging: false,
  });
  partner.effects.dashRemaining = 0;
  knock(diver, partner);
}

/** Of two bodies lying across each other the one that fell later is on top, and gets up first. */
function pileUp(first: Player, second: Player): void {
  const isSettled = first.isOnPartner || second.isOnPartner;
  if (isSettled || [first, second].some(isRising) || !areTouching(bodyOf(first), bodyOf(second))) {
    return;
  }
  const [upper, lower] = first.lieElapsed < second.lieElapsed ? [first, second] : [second, first];
  upper.isOnPartner = true;
  upper.velocityX = 0;
  upper.velocityY = 0;
  upper.lieRemaining = knockDown.upperLieTime;
  lower.lieRemaining = knockDown.upperLieTime + knockDown.lowerDelay;
}

/** A body is checked against the other one at the ends of this many parts of it. */
const touchParts = 4;
const touchShares = Array.from({ length: touchParts + 1 }, (_, index) => index / touchParts);

function areTouching({ from, to }: Segment, other: Segment): boolean {
  return touchShares.some((share) => {
    const spot = {
      x: linearInterpolation(from.x, to.x, share),
      y: linearInterpolation(from.y, to.y, share),
    };
    const nearest = nearestOnSegment(other, spot);
    return Math.hypot(nearest.x - spot.x, nearest.y - spot.y) < knockDown.touchDistance;
  });
}

/** The player doesn't walk through the lying partner, and steps off them getting up. */
function keepOff(player: Player, lying: Player, deltaTime: number): void {
  const away = directionTo(nearestOnSegment(bodyOf(lying), player), player);
  const overlap = bump.bodyDistance - away.distance;
  if (overlap <= 0) {
    return;
  }
  const before = { x: player.x, y: player.y };
  const push = Math.min(overlap, knockDown.stepOffSpeed * deltaTime);
  player.x += away.x * push;
  player.y += away.y * push;
  clampToHalf(player, before);
  const speedInto = -(player.velocityX * away.x + player.velocityY * away.y);
  if (speedInto > 0) {
    player.velocityX += away.x * speedInto;
    player.velocityY += away.y * speedInto;
  }
}

/** The racket meeting the ball clips a partner standing too close; returns whether it did. */
export function clipPartner(hitter: Player): boolean {
  const partner = partnerOf(hitter);
  if (!partner || distanceFrom(hitter, partner.x, partner.y) >= bump.racketDistance) {
    return false;
  }
  partner.bumpRemaining = bump.staggerTime;
  knock(hitter, partner);
  return true;
}

/** `culprit` knocks into `partner`: it clacks, the culprit apologizes. */
function knock(culprit: Player, partner: Player): void {
  shout(culprit, bumpShout);
  cueSound(SoundName.Bump);
  displayState.events.push({
    kind: GameEventKind.Bump,
    x: (culprit.x + partner.x) / 2,
    y: (culprit.y + partner.y) / 2,
    z: bump.contactZ,
  });
}
