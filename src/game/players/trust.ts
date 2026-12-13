// How far the players are relied on, by how they have played in the match: a bot covers for a
// partner it distrusts, the opponents aim at them, and the shaky ones are more nervous.
import { nerves, trust } from '../../config/bots.js';
import { centerX } from '../../config/court.js';
import { clamp } from '../../utils/math.js';
import { teams } from '../courtGeometry.js';
import { partnerOf } from './pair.js';
import { isGamePoint, pointStake, Stake } from '../rules/stakes.js';
import { matchState, rallyState, teamPlayers, courtEffects } from '../state.js';
import { PointKind } from '../rules/stats.js';
import { isHuman, type Player, type Team } from '../types.js';

/** Changes everyone's trust after a point; `culprit` — who lost it, if it was no shot that did. */
export function recordTrust(kind: PointKind, culprit: Player | null): void {
  const { lastHitter, receiver } = rallyState;
  for (const player of matchState.players) {
    changeTrust(player, trust.recovery);
  }
  if (kind === PointKind.Error || kind === PointKind.DoubleFault) {
    penalize(culprit ?? lastHitter, trust.error);
  } else if (kind === PointKind.Winner || kind === PointKind.Ace) {
    creditReturn();
    changeTrust(lastHitter, trust.winner);
    penalize(receiver, trust.missed);
  }
}

/** The last hit got through: its player is relied on more, unless it was a serve. */
export function creditReturn(): void {
  if (!rallyState.isServe) {
    const reward = rallyState.isHardReturn ? trust.hardReturn : trust.return;
    changeTrust(rallyState.lastHitter, reward);
  }
}

/**
 * Whether an opponent's ability makes it harder for the player: the ball is hit with one, or the
 * player is stunned, shaken, frozen or slowed in time.
 */
export function isAgainstAbility(player: Player): boolean {
  const isTimeSlowed =
    courtEffects.timeSlowRemaining > 0 && courtEffects.timeSlowCaster?.team !== player.team;
  const isHampered =
    player.effects.stunRemaining > 0 ||
    player.effects.shakenRemaining > 0 ||
    player.effects.slowRemaining > 0;
  const isSpecialBall =
    player.team !== rallyState.lastHitTeam && rallyState.lastShotAbility !== null;
  return isTimeSlowed || isHampered || isSpecialBall;
}

/** Whether the player is up against an ability; the last hitter, also if they were when they hit. */
export function isHardFor(player: Player): boolean {
  return (player === rallyState.lastHitter && rallyState.isHardReturn) || isAgainstAbility(player);
}

/** Takes the penalty off the player's trust, less of it if they were up against an ability. */
function penalize(player: Player | null, penalty: number): void {
  if (!player) {
    return;
  }
  changeTrust(player, isHardFor(player) ? penalty * trust.abilityScale : penalty);
}

function changeTrust(player: Player | null, change: number): void {
  if (player) {
    player.trust = clamp(player.trust + change, 0, 1);
  }
}

/** How much less the player is relied on than the partner: 0 — no less, or no partner; 1 — not at all. */
export function distrustOf(player: Player): number {
  const partner = partnerOf(player);
  if (!partner) {
    return 0;
  }
  const gap = partner.trust - player.trust - trust.tolerance;
  return Math.max(0, gap / (1 - trust.tolerance));
}

export function distrustedOf(players: Player[]): Player | undefined {
  return players.find((player) => distrustOf(player) > 0);
}

/**
 * How far the border between the partners' sides is moved along x into the distrusted one's side, m.
 * Only a bot covers for its partner: a human isn't left a ball they don't expect.
 */
export function zoneShiftOf(team: Team): number {
  const distrusted = distrustedOf(teamPlayers(team));
  const partner = distrusted && partnerOf(distrusted);
  if (!distrusted || (partner && isHuman(partner))) {
    return 0;
  }
  const distrust = distrustOf(distrusted);
  const stage = trust.zoneStages.find((candidate) => distrust >= candidate.distrust);
  const shift = stage?.shift ?? distrust * trust.maxZoneShift;
  return Math.sign(distrusted.homeX - centerX) * shift;
}

/** How tense the point is for what is at stake in it: 0 — not at all. */
export function pointPressure(): number {
  const atStake = pointStake()?.stake;
  if (atStake) {
    return atStake === Stake.Match ? nerves.matchPoint : nerves.setPoint;
  }
  return teams.some(isGamePoint) ? nerves.gamePoint : 0;
}

/** How much wider a bot's shot spreads for what is at stake in the point. */
export function nervesScale(player: Player): number {
  return 1 + pointPressure() * (2 - player.trust);
}
