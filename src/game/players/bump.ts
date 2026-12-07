// Partners in each other's way: their bodies can't pass through each other, running into each
// other they bump, and a racket meeting the ball clips a partner standing too close.
import { playSound } from '../../audio/effects.js';
import { bump } from '../../config/players.js';
import { SoundName } from '../../config/sounds.js';
import { directionTo } from '../../utils/geometry.js';
import { distanceFrom, teams } from '../geometry.js';
import { clampToHalf, partnerOf } from './players.js';
import { shout } from '../rules/rally.js';
import { displayState, teamPlayers } from '../state.js';
import { ImpactKind, type Player } from '../types.js';

/** What a player shouts knocking into the partner. */
export const bumpShout = 'PERDON!';

/**
 * Partners closer than `bump.bodyDistance` are pushed apart and stop running into each other;
 * ran into each other fast, they both stagger.
 */
export function separatePartners(): void {
  for (const team of teams) {
    const pair = teamPlayers(team);
    if (pair.length < 2) {
      continue;
    }
    const [first, second] = pair;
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
    // How fast each runs toward the other.
    const firstToward = first.velocityX * normalX + first.velocityY * normalY;
    const secondToward = -(second.velocityX * normalX + second.velocityY * normalY);
    const closingSpeed = firstToward + secondToward;
    if (closingSpeed <= 0) {
      continue;
    }
    const halfClosing = closingSpeed / 2;
    first.velocityX -= normalX * halfClosing;
    first.velocityY -= normalY * halfClosing;
    second.velocityX += normalX * halfClosing;
    second.velocityY += normalY * halfClosing;
    if (closingSpeed > bump.minSpeed) {
      const [culprit, other] = firstToward > secondToward ? [first, second] : [second, first];
      culprit.bumpRemaining = bump.staggerTime;
      knock(culprit, other);
    }
  }
}

/** The racket meeting the ball clips a partner standing too close; returns whether it did. */
export function clipPartner(hitter: Player): boolean {
  const partner = partnerOf(hitter);
  if (!partner || distanceFrom(hitter, partner.x, partner.y) >= bump.racketDistance) {
    return false;
  }
  knock(hitter, partner);
  return true;
}

/** `culprit` knocks into `partner`: the partner staggers, it clacks, the culprit apologizes. */
function knock(culprit: Player, partner: Player): void {
  partner.bumpRemaining = bump.staggerTime;
  shout(culprit, bumpShout);
  playSound(SoundName.Bump);
  displayState.impacts.push({
    kind: ImpactKind.Bump,
    x: (culprit.x + partner.x) / 2,
    y: (culprit.y + partner.y) / 2,
    z: bump.contactZ,
  });
}
