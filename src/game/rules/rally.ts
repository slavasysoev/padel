// What happens during a rally: hits, ball events, faults and the end of a point.
import { cueCheer, cueGasp, cueSound } from '../sounds.js';
import { crowd } from '../../config/crowd.js';
import { ballRadius } from '../../config/physics.js';
import { directionTo } from '../../utils/geometry.js';
import { bodyHit, celebration, flinch } from '../../config/players.js';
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
import { opponentOf } from '../courtGeometry.js';
import { alongWall, isBackWall, paneAt, strikeGlass } from '../ball/glass.js';
import { judgeBallEvent } from './judge.js';
import { isGamePoint, pointStake, Stake } from './stakes.js';
import { PointKind, pointKindOf, recordPoint } from './stats.js';
import {
  frameOutput,
  pointOutcome,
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
import { recordTactics } from '../players/tactics.js';
import { recordTrust } from '../players/trust.js';
import { recordLoss } from '../players/weaknesses.js';
import {
  GameEventKind,
  Phase,
  PhysicsEventKind,
  type PendingResult,
  type PhysicsEvent,
  type Player,
  Team,
  UmpireSignal,
  isHuman,
} from '../types.js';
import { winnerShout, shout } from '../players/shout.js';
const glassBrokenReason = 'GLASS BROKEN!';

/** Applause and the winner's/loser's jingle, and how the players are going to take it. */
export function celebratePoint(winner: Team, rallyHits: number): void {
  pointOutcome.reactionVariant = Math.floor(Math.random() * celebration.reactionVariants);
  cueSound(winner === Team.First ? SoundName.Win : SoundName.Lose);
  cueCheer(rallyHits);
}

function beginPointPause(
  result: PendingResult,
  reason: string,
  headline: string,
  duration: number,
): void {
  matchState.phase = Phase.PointOver;
  matchState.pendingResult = result;
  pointOutcome.reason = reason;
  pointOutcome.headline = headline;
  matchState.pointPauseRemaining = duration;
  pointOutcome.umpireSignal = null;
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
  pointOutcome.isOwnError = winner !== rallyState.lastHitTeam;
  pointOutcome.winsGame = isGamePoint(winner);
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
    pointOutcome.umpireSignal = signal;
    return;
  }
  matchState.faults++;
  if (matchState.faults >= servesPerPoint) {
    endPoint(opponentOf(team), 'DOUBLE FAULT', PointKind.DoubleFault);
    pointOutcome.umpireSignal = signal;
    return;
  }
  beginPointPause({ kind: 'secondServe' }, 'FAULT', 'SECOND SERVE', timing.secondServePause);
  pointOutcome.umpireSignal = signal;
  cueSound(SoundName.Net);
  cueGasp(crowd.faultOoh);
}

/** Reaction to the ball's physical events: sound, marks and rules. */
export function onBallEvent(event: PhysicsEvent): void {
  const crackedPane = event.kind === PhysicsEventKind.Wall ? strikeGlass(event, ball) : null;
  if (crackedPane?.isBroken) {
    frameOutput.events.push({
      kind: GameEventKind.GlassBreak,
      x: ball.x,
      y: ball.y,
      z: ball.z,
      wall: crackedPane.wall,
    });
    cueSound(SoundName.GlassBreak);
    cueGasp();
  } else if (event.kind === PhysicsEventKind.Floor) {
    displayState.marks.push({ x: ball.x, y: ball.y, remaining: bounceMarkLifetime });
    frameOutput.events.push({ kind: GameEventKind.Floor, x: ball.x, y: ball.y, z: 0 });
    cueSound(SoundName.Bounce);
  } else if (event.kind === PhysicsEventKind.Wall) {
    const { wall, impactSpeed } = event;
    frameOutput.events.push({
      kind: GameEventKind.Wall,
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
    cueSound(sound);
  } else if (event.kind === PhysicsEventKind.Stands) {
    frameOutput.events.push({ kind: GameEventKind.Stands, x: ball.x, y: ball.y, z: ball.z });
    cueSound(SoundName.Ouch);
    cueGasp();
  } else if (event.kind === PhysicsEventKind.Net) {
    frameOutput.events.push({
      kind: GameEventKind.Net,
      x: ball.x,
      y: ball.y,
      z: ball.z,
      impactSpeed: event.impactSpeed,
      impactDirection: event.impactDirection,
    });
    cueSound(SoundName.Net);
  }

  if (matchState.phase !== Phase.Rally) {
    return;
  }
  if (event.kind === PhysicsEventKind.Net) {
    // The ball clipped the cable during a rally — the stands gasp.
    if (!rallyState.isNetTouched && !rallyState.isServe) {
      cueGasp();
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
  if (event.kind === PhysicsEventKind.Floor) {
    rallyState.bounces++;
  }
  if (rallyState.bounces >= 1 && event.kind === PhysicsEventKind.Wall && isBackWall(event.wall)) {
    rallyState.isOffBackGlass = true;
  }
  const judgement = judgeBallEvent(event, ball, rallyState);
  if (judgement.kind === 'fault') {
    fault(rallyState.lastHitTeam, judgement.reason, judgement.signal);
  } else if (judgement.kind === 'pointForLastHitter') {
    const defender = opponentOf(rallyState.lastHitTeam);
    const isShieldable = event.kind === PhysicsEventKind.Floor && event.courtHalf === defender;
    if (!(isShieldable && saveByShield(defender))) {
      endPoint(rallyState.lastHitTeam, judgement.reason);
    }
  } else if (isTraining()) {
    // The player's ball is judged where it first lands.
    if (judgement.kind === 'let') {
      finishAttempt('LET');
    } else if (event.kind === PhysicsEventKind.Floor && rallyState.lastHitTeam === Team.First) {
      judgeAttempt();
    }
  } else if (judgement.kind === 'let') {
    beginPointPause({ kind: 'let' }, '', 'LET', timing.secondServePause);
    pointOutcome.umpireSignal = UmpireSignal.Let;
  }
}

/** A player who ran into the net this frame in a rally flinches, and their team loses the point. */
export function checkNetTouches(): void {
  for (const event of frameOutput.events) {
    if (event.kind !== GameEventKind.NetTouch || matchState.phase !== Phase.Rally) {
      continue;
    }
    const { toucher } = event;
    toucher.netTouchRemaining = flinch.netTouchTime;
    endPoint(opponentOf(toucher.team), 'NET TOUCH', PointKind.Error, toucher);
    cueGasp(crowd.faultOoh);
  }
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
    if (isTraining() && !isHuman(player)) {
      judgeAttempt();
      return;
    }
    player.bodyHitRemaining = flinch.bodyHitTime;
    endPoint(opponentOf(player.team), 'HIT BY BALL', PointKind.Error, player);
    return;
  }
}
