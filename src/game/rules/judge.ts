// The rules of a rally in one place: used both by the match (for real events)
// and by the bots (to predict whether a flying ball can still be returned).
import { lineTolerance, netY, serviceDistance } from '../../config/court.js';
import { isBesideCourt } from '../geometry.js';
import { rallyState } from '../state.js';
import {
  PhysicsEventType,
  UmpireSignal,
  type Ball,
  type PhysicsEvent,
  type Team,
} from '../types.js';

/** What the judge needs to know about the rally. `bounces` already includes a floor event being judged. */
export type RallySituation = {
  lastHitTeam: Team;
  bounces: number;
  isServe: boolean;
  isNetTouched: boolean;
};

export type Judgement =
  | { kind: 'inPlay' }
  /** The last hitter made an error: a second serve or a lost point. */
  | { kind: 'fault'; reason: string; signal?: UmpireSignal }
  /** The point goes to the last hitter. */
  | { kind: 'pointForLastHitter'; reason: string }
  /** The serve touched the net and landed in the box: serve again. */
  | { kind: 'let' };

const inPlay: Judgement = { kind: 'inPlay' };

function out(reason = 'OUT'): Judgement {
  return { kind: 'fault', reason, signal: UmpireSignal.Out };
}

export function inServiceBox(ball: Ball): boolean {
  return (
    ball.x >= rallyState.serveBox.minX - lineTolerance &&
    ball.x <= rallyState.serveBox.maxX + lineTolerance &&
    Math.abs(ball.y - netY) <= serviceDistance + lineTolerance
  );
}

export function judgeBallEvent(
  event: PhysicsEvent,
  ball: Ball,
  situation: RallySituation,
): Judgement {
  if (event.type === PhysicsEventType.Floor) {
    if (situation.bounces > 1) {
      return { kind: 'pointForLastHitter', reason: secondBounceReason(ball, situation) };
    }
    if (isBesideCourt(ball.x)) {
      return out();
    }
    if (event.courtHalf === situation.lastHitTeam) {
      return { kind: 'fault', reason: situation.isNetTouched ? 'NET' : 'SHORT' };
    }
    if (situation.isServe && !inServiceBox(ball)) {
      return out();
    }
    if (situation.isServe && situation.isNetTouched) {
      return { kind: 'let' };
    }
    return inPlay;
  }
  if (event.type === PhysicsEventType.Wall) {
    // Before the bounce the ball can't hit any mesh; a serve can't even after it.
    if (event.isMesh && (situation.bounces === 0 || situation.isServe)) {
      return out('OUT: MESH');
    }
    // Before the bounce the ball can't hit the opponent's glass; a serve can't hit any glass.
    if (
      situation.bounces === 0 &&
      (event.courtHalf !== situation.lastHitTeam || situation.isServe)
    ) {
      return out('OUT: GLASS');
    }
    return inPlay;
  }
  // Out of the court before the bounce is out; after it the ball is played on beside the court.
  if (event.type === PhysicsEventType.Exit && situation.bounces === 0) {
    return out();
  }
  if (event.type === PhysicsEventType.Out || event.type === PhysicsEventType.Stands) {
    if (situation.bounces >= 1) {
      return { kind: 'pointForLastHitter', reason: outReason(ball) };
    }
    return out();
  }
  return inPlay;
}

/** Out after the bounce: over a side wall (por 3), not played back; or over the back wall (por 4). */
function outReason(ball: Ball): string {
  return isBesideCourt(ball.x) ? 'POR 3!' : 'POR 4!';
}

function secondBounceReason(ball: Ball, situation: RallySituation): string {
  if (situation.isServe) {
    return 'ACE!';
  }
  return isBesideCourt(ball.x) ? outReason(ball) : 'TWO BOUNCES';
}
