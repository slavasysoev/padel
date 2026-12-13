// Partners in each other's way: their bodies can't pass through each other, running into each
// other they bump, and a racket meeting the ball clips a partner standing too close. A dive into
// the partner knocks them down, and the bodies may end up one on the other.
import { cueSound } from '../sounds.js';
import { bump, dive, knockDown } from '../../config/players.js';
import { SoundName } from '../../config/sounds.js';
import {
  distanceBetween,
  directionTo,
  nearestOnSegment,
  type Segment,
} from '../../utils/geometry.js';
import { linearInterpolation } from '../../utils/math.js';
import { teams } from '../courtGeometry.js';
import { bodyOf, isDiving, isDown, isLying, type DivingPlayer, type LyingPlayer } from './fall.js';
import { helperOf } from './pairMoments.js';
import { frameOutput, teamPlayers } from '../state.js';
import { clampToHalf } from './bounds.js';
import { partnerOf } from './pair.js';
import { shout } from './shout.js';
import { GameEventKind, type Player, PoseKind } from '../types.js';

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
      stagger(culprit);
      stagger(other);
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
  if (isLying(first) && isLying(second)) {
    pileUp(first, second);
  }
  const areDiving = isDiving(first) && isDiving(second);
  if (areDiving && distanceBetween(first, second) < knockDown.diversDistance) {
    const { culprit, other, closingSpeed } = stopClosing(first, second);
    if (closingSpeed > bump.minSpeed) {
      knock(culprit, other);
    }
  }
  for (const [player, partner] of [
    [first, second],
    [second, first],
  ]) {
    if (isDiving(player) && !isDown(partner)) {
      diveInto(player, partner);
    } else if (isLying(player) && canStepOff(partner) && helperOf(player) !== partner) {
      keepOff(partner, player, deltaTime);
    }
  }
}

/** On the feet, or getting up from on top of the partner. */
function canStepOff(player: Player): boolean {
  return !isDown(player) || (isLying(player) && player.pose.isOnPartner && isRising(player));
}

function isRising(player: Player): boolean {
  return isLying(player) && player.pose.remaining < dive.riseTime;
}

/** A diver flying into the partner fast enough takes them off their feet. */
function diveInto(diver: DivingPlayer, partner: Player): void {
  const nearest = nearestOnSegment(bodyOf(diver), partner);
  if (distanceBetween(partner, nearest) >= bump.bodyDistance) {
    return;
  }
  const toward = directionTo(diver, partner);
  const closingSpeed =
    (diver.velocityX - partner.velocityX) * toward.x +
    (diver.velocityY - partner.velocityY) * toward.y;
  if (closingSpeed <= bump.minSpeed) {
    return;
  }
  const { direction } = diver.pose;
  Object.assign(partner, {
    pose: {
      kind: PoseKind.Lie,
      remaining: knockDown.lieTime,
      elapsed: 0,
      direction,
      isKnockedDown: true,
      isOnPartner: false,
    },
    velocityX: direction.x * knockDown.speed,
    velocityY: direction.y * knockDown.speed,
    swingRemaining: 0,
    isCharging: false,
  });
  partner.effects.dashRemaining = 0;
  knock(diver, partner);
}

/** Of two bodies lying across each other the one that fell later is on top, and gets up first. */
function pileUp(first: LyingPlayer, second: LyingPlayer): void {
  const isSettled = first.pose.isOnPartner || second.pose.isOnPartner;
  if (isSettled || [first, second].some(isRising) || !areTouching(bodyOf(first), bodyOf(second))) {
    return;
  }
  const isFirstLater = first.pose.elapsed < second.pose.elapsed;
  const [upper, lower] = isFirstLater ? [first, second] : [second, first];
  upper.pose.isOnPartner = true;
  upper.velocityX = 0;
  upper.velocityY = 0;
  upper.pose.remaining = knockDown.upperLieTime;
  lower.pose.remaining = knockDown.upperLieTime + knockDown.lowerDelay;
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
  if (!partner || distanceBetween(hitter, partner) >= bump.racketDistance) {
    return false;
  }
  stagger(partner);
  knock(hitter, partner);
  return true;
}

/** The body jolts away for `bump.staggerTime`; one on the floor stays there. */
function stagger(player: Player): void {
  if (!isDown(player)) {
    player.pose = { kind: PoseKind.Bump, remaining: bump.staggerTime };
  }
}

/** `culprit` knocks into `partner`: it clacks, the culprit apologizes. */
function knock(culprit: Player, partner: Player): void {
  shout(culprit, bumpShout);
  cueSound(SoundName.Bump);
  frameOutput.events.push({
    kind: GameEventKind.Bump,
    x: (culprit.x + partner.x) / 2,
    y: (culprit.y + partner.y) / 2,
    z: bump.contactZ,
  });
}
