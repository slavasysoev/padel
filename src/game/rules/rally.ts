// What happens during a rally: hits, ball events, faults and the end of a point.
import { crowdReactToNet, crowdReactToPoint } from '../../audio/crowd.js';
import { playSound } from '../../audio/effects.js';
import { netHeight, netY } from '../../config/court.js';
import { crowd } from '../../config/crowd.js';
import { ballRadius } from '../../config/physics.js';
import { directionTo } from '../../utils/geometry.js';
import { bodyHit, celebration, flinch, shoutTime, wallTouch } from '../../config/players.js';
import {
  bounceMarkLifetime,
  matchPointSlowMotion,
  servesPerPoint,
  timing,
} from '../../config/rules.js';
import { SoundName } from '../../config/sounds.js';
import { crowdView } from '../../config/venue.js';
import { randomPick } from '../../utils/random.js';
import { saveByShield } from '../abilities/abilities.js';
import { updateFormations } from '../players/formation.js';
import { forwardOf, opponentOf } from '../geometry.js';
import { alongWall, isBackWall, paneAt, shakePane, strikeGlass } from '../ball/glass.js';
import { judgeBallEvent } from './judge.js';
import { popDecoy } from '../abilities/shotAbilities.js';
import { isGamePoint, pointStake, Stake } from './stakes.js';
import { PointKind, pointKindOf, recordPoint } from './stats.js';
import {
  ball,
  displayState,
  distanceToBall,
  isTraining,
  matchState,
  rallyState,
  teamPlayers,
  timeSinceLastHit,
} from '../state.js';
import { finishAttempt, judgeAttempt } from '../match/training.js';
import { planPairMoments } from '../players/pairMoments.js';
import { Reaction, reactionOf } from '../players/reactions.js';
import { recordTactics } from '../players/tactics.js';
import { creditReturn, isAgainstAbility, recordTrust } from '../players/trust.js';
import { challengesNow, recordLoss, recordReturn } from '../players/weaknesses.js';
import {
  type CourtWall,
  ImpactKind,
  Phase,
  PhysicsEventType,
  type PendingResult,
  type PhysicsEvent,
  type Player,
  Team,
  UmpireSignal,
} from '../types.js';

/** What a winner of a point or the match shouts; calling the ball, and leaving it to the partner; arguing it was in. */
export const winnerShout = 'VAMOS!';
export const callShout = 'MIA!';
export const leaveShout = 'TUYA!';
const argueShout = 'DENTRO!';
const glassBrokenReason = 'GLASS BROKEN!';

/** Resets the rally counters for a new hit by `team`; a serve starts a fresh rally. */
export function registerHit(team: Team, isServe: boolean, hitter: Player | null): void {
  // Read off the incoming ball, before this hit takes its place.
  if (!isServe) {
    creditReturn();
    recordReturn();
  }
  rallyState.answeredChallenges = isServe ? [] : challengesNow();
  rallyState.challenges = [];
  rallyState.isHardReturn = !isServe && hitter !== null && isAgainstAbility(hitter);
  rallyState.lastHitTeam = team;
  rallyState.lastHitter = hitter;
  rallyState.bounces = 0;
  rallyState.isServe = isServe;
  rallyState.isNetTouched = false;
  rallyState.isOffBackGlass = false;
  rallyState.lastHitTime = matchState.time;
  rallyState.hits = isServe ? 0 : rallyState.hits + 1;
  rallyState.isCallDecided = false;
  rallyState.receiver = null;
  rallyState.calledReceiver = null;
  rallyState.lastShotAbility = null;
  updateFormations();
  popDecoy();
}

export function shout(player: Player, text: string): void {
  player.shout = text;
  player.shoutRemaining = shoutTime;
}

/** Applause and the winner's/loser's jingle, and how the players are going to take it. */
export function celebratePoint(winner: Team, rallyHits: number): void {
  displayState.reactionVariant = Math.floor(Math.random() * celebration.reactionVariants);
  playSound(winner === Team.First ? SoundName.Win : SoundName.Lose);
  crowdReactToPoint(rallyHits);
}

function beginPointPause(
  result: PendingResult,
  reason: string,
  headline: string,
  duration: number,
): void {
  matchState.phase = Phase.PointOver;
  matchState.pendingResult = result;
  displayState.pointReason = reason;
  displayState.pointHeadline = headline;
  matchState.pointPauseRemaining = duration;
  displayState.umpireSignal = null;
}

/** `culprit` — who lost the point, if it was no shot that did. */
export function endPoint(
  winner: Team,
  reason: string,
  kind: PointKind = pointKindOf(winner),
  culprit: Player | null = null,
): void {
  if (matchState.phase !== Phase.Rally) {
    return;
  }
  if (isTraining()) {
    if (winner === Team.First) {
      judgeAttempt();
    } else {
      finishAttempt(reason);
    }
    return;
  }
  recordPoint(winner, kind);
  recordTrust(kind, culprit);
  recordLoss(kind, culprit);
  recordTactics(winner);
  beginPointPause(
    { kind: 'point', winner },
    reason,
    winner === Team.First ? 'YOUR POINT!' : 'OPPONENT POINT',
    timing.pointPause,
  );
  displayState.pointIsOwnError = winner !== rallyState.lastHitTeam;
  displayState.pointWinsGame = isGamePoint(winner);
  celebratePoint(winner, rallyState.hits);
  planPairMoments(winner);
  const atStake = pointStake();
  if (atStake?.team === winner && atStake.stake === Stake.Match && !matchState.isDemo) {
    displayState.slowMotionRemaining = matchPointSlowMotion.duration;
  }
  const cheer = crowdView.cheer;
  const reactionTime = Math.min(cheer.max, cheer.base + cheer.perHit * rallyState.hits);
  // The stands cheer a point that was won, and groan at one that was given away.
  const isError = kind === PointKind.Error || kind === PointKind.DoubleFault;
  displayState.cheerRemaining = isError ? 0 : reactionTime;
  displayState.groanRemaining = isError ? reactionTime : 0;
  // Input isn't read while the players celebrate: a held charge would hang over the pause.
  for (const player of matchState.players) {
    player.isCharging = false;
  }
  shout(randomPick(teamPlayers(winner)), winnerShout);
}

function fault(team: Team, reason: string, signal: UmpireSignal | null = null): void {
  if (matchState.phase !== Phase.Rally) {
    return;
  }
  if (isTraining()) {
    finishAttempt(reason);
    return;
  }
  // The signal is set after the pause starts, which clears it.
  if (!rallyState.isServe) {
    endPoint(opponentOf(team), reason);
    displayState.umpireSignal = signal;
    const hitter = rallyState.lastHitter;
    if (hitter && reactionOf(hitter, opponentOf(team)) === Reaction.Argue) {
      shout(hitter, argueShout);
    }
    return;
  }
  matchState.faults++;
  if (matchState.faults >= servesPerPoint) {
    endPoint(opponentOf(team), 'DOUBLE FAULT', PointKind.DoubleFault);
    displayState.umpireSignal = signal;
    return;
  }
  beginPointPause({ kind: 'secondServe' }, 'FAULT', 'SECOND SERVE', timing.secondServePause);
  displayState.umpireSignal = signal;
  playSound(SoundName.Net);
  crowdReactToNet(crowd.faultOoh);
}

/** Reaction to the ball's physical events: sound, marks and rules. */
export function onBallEvent(event: PhysicsEvent): void {
  const crackedPane = event.wallHit ? strikeGlass(event.wallHit, ball) : null;
  if (crackedPane?.isBroken) {
    displayState.impacts.push({
      kind: ImpactKind.GlassBreak,
      x: ball.x,
      y: ball.y,
      z: ball.z,
      wall: crackedPane.wall,
    });
    playSound(SoundName.GlassBreak);
    crowdReactToNet();
  } else if (event.type === PhysicsEventType.Floor) {
    displayState.marks.push({ x: ball.x, y: ball.y, remaining: bounceMarkLifetime });
    displayState.impacts.push({ kind: ImpactKind.Floor, x: ball.x, y: ball.y, z: 0 });
    playSound(SoundName.Bounce);
  } else if (event.wallHit) {
    const { wall, impactSpeed } = event.wallHit;
    displayState.impacts.push({
      kind: ImpactKind.Wall,
      x: ball.x,
      y: ball.y,
      z: ball.z,
      wall,
      impactSpeed,
    });
    let sound: SoundName = SoundName.GlassCrack;
    if (!crackedPane) {
      sound = paneAt(wall, alongWall(wall, ball)) ? SoundName.Wall : SoundName.Mesh;
    }
    playSound(sound);
  } else if (event.type === PhysicsEventType.Stands) {
    displayState.impacts.push({ kind: ImpactKind.Stands, x: ball.x, y: ball.y, z: ball.z });
    playSound(SoundName.Ouch);
    crowdReactToNet();
  } else if (event.type === PhysicsEventType.Net) {
    displayState.impacts.push({
      kind: ImpactKind.Net,
      x: ball.x,
      y: ball.y,
      z: ball.z,
      impactSpeed: event.netImpactSpeed,
      impactDirection: event.netDirection,
    });
    playSound(SoundName.Net);
  }

  if (matchState.phase !== Phase.Rally) {
    return;
  }
  if (event.type === PhysicsEventType.Net) {
    // The ball clipped the cable during a rally — the stands gasp.
    if (!rallyState.isNetTouched && !rallyState.isServe) {
      crowdReactToNet();
    }
    rallyState.isNetTouched = true;
    return;
  }
  if (crackedPane?.isBroken) {
    // The ball is out through the glass: a winner after its bounce, else the hitter's error.
    if (rallyState.bounces >= 1) {
      endPoint(rallyState.lastHitTeam, glassBrokenReason);
    } else {
      fault(rallyState.lastHitTeam, glassBrokenReason);
    }
    return;
  }
  if (event.type === PhysicsEventType.Floor) {
    rallyState.bounces++;
  }
  if (rallyState.bounces >= 1 && event.wallHit && isBackWall(event.wallHit.wall)) {
    rallyState.isOffBackGlass = true;
  }
  const judgement = judgeBallEvent(event, ball, rallyState);
  if (judgement.kind === 'fault') {
    fault(rallyState.lastHitTeam, judgement.reason, judgement.signal);
  } else if (judgement.kind === 'pointForLastHitter') {
    const defender = opponentOf(rallyState.lastHitTeam);
    const isShieldable = event.type === PhysicsEventType.Floor && event.courtHalf === defender;
    if (!(isShieldable && saveByShield(defender))) {
      endPoint(rallyState.lastHitTeam, judgement.reason);
    }
  } else if (isTraining()) {
    // The player's ball is judged where it first lands.
    if (judgement.kind === 'let') {
      finishAttempt('LET');
    } else if (event.type === PhysicsEventType.Floor && rallyState.lastHitTeam === Team.First) {
      judgeAttempt();
    }
  } else if (judgement.kind === 'let') {
    beginPointPause({ kind: 'let' }, '', 'LET', timing.secondServePause);
    displayState.umpireSignal = UmpireSignal.Let;
  }
}

/** A player ran into the net: it shakes, and in a rally their team loses the point. */
export function touchNet(player: Player, speed: number): void {
  displayState.impacts.push({
    kind: ImpactKind.NetTouch,
    x: player.x,
    y: netY,
    z: netHeight,
    impactSpeed: speed,
    impactDirection: forwardOf(player.team),
  });
  playSound(SoundName.Net);
  if (matchState.phase !== Phase.Rally) {
    return;
  }
  player.netTouchRemaining = flinch.netTouchTime;
  endPoint(opponentOf(player.team), 'NET TOUCH', PointKind.Error, player);
  crowdReactToNet(crowd.faultOoh);
}

/** A player ran into a wall in a rally: they brace against it, the glass shakes. */
export function touchWall(player: Player, wall: CourtWall, speed: number): void {
  const pane = paneAt(wall, alongWall(wall, player));
  if (matchState.phase !== Phase.Rally || pane?.isBroken) {
    return;
  }
  player.wallTouchRemaining = wallTouch.time;
  player.wallTouched = wall;
  if (pane) {
    shakePane(pane, speed);
  }
  playSound(pane ? SoundName.Wall : SoundName.Mesh);
}

/** The ball bounces off the player's body instead of flying through it. */
function bounceOffBody(player: Player): void {
  const away = directionTo(player, ball);
  const approach = ball.velocityX * away.x + ball.velocityY * away.y;
  if (approach < 0) {
    const push = approach * (1 + bodyHit.restitution);
    ball.velocityX -= push * away.x;
    ball.velocityY -= push * away.y;
  }
  ball.x = player.x + away.x * (bodyHit.radius + ballRadius);
  ball.y = player.y + away.y * (bodyHit.radius + ballRadius);
}

/**
 * The ball touched a player's body: it bounces off, and in a rally their team loses the point.
 * The training bot is no fault to hit: the shot is judged there and then, as if it had landed.
 */
export function checkBodyHits(): void {
  if (ball.isOut) {
    return;
  }
  for (const player of matchState.players) {
    const isHitterSafe =
      player.team === rallyState.lastHitTeam && timeSinceLastHit() < bodyHit.hitterGrace;
    if (isHitterSafe || ball.z >= bodyHit.height || distanceToBall(player) >= bodyHit.radius) {
      continue;
    }
    bounceOffBody(player);
    if (matchState.phase !== Phase.Rally) {
      return;
    }
    if (isTraining() && !player.controls) {
      judgeAttempt();
      return;
    }
    player.bodyHitRemaining = flinch.bodyHitTime;
    endPoint(opponentOf(player.team), 'HIT BY BALL', PointKind.Error, player);
    return;
  }
}
