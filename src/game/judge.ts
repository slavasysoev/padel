// The rules of a rally in one place: used both by the match (for real events)
// and by the bots (to predict whether a flying ball can still be returned).
import { lineTolerance, netY, serviceDistance } from '../config/court.js';
import { rallyState } from './state.js';
import { PhysicsEventType, type Ball, type PhysicsEvent, type Team } from './types.js';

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
  | { kind: 'fault'; reason: string }
  /** The point goes to the last hitter. */
  | { kind: 'pointForLastHitter'; reason: string }
  /** The serve touched the net and landed in the box: serve again. */
  | { kind: 'let' };

const inPlay: Judgement = { kind: 'inPlay' };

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
      return {
        kind: 'pointForLastHitter',
        reason: situation.isServe ? 'ACE!' : 'TWO BOUNCES',
      };
    }
    if (event.courtHalf === situation.lastHitTeam) {
      return { kind: 'fault', reason: situation.isNetTouched ? 'NET' : 'SHORT' };
    }
    if (situation.isServe && !inServiceBox(ball)) {
      return { kind: 'fault', reason: 'OUT' };
    }
    if (situation.isServe && situation.isNetTouched) {
      return { kind: 'let' };
    }
    return inPlay;
  }
  if (event.type === PhysicsEventType.Wall) {
    // Before the bounce the ball can't hit the opponent's glass; a serve can't hit any glass.
    if (
      situation.bounces === 0 &&
      (event.courtHalf !== situation.lastHitTeam || situation.isServe)
    ) {
      return { kind: 'fault', reason: 'OUT: GLASS' };
    }
    return inPlay;
  }
  if (event.type === PhysicsEventType.Out) {
    if (situation.bounces >= 1) {
      return { kind: 'pointForLastHitter', reason: 'BALL OUT!' };
    }
    return { kind: 'fault', reason: 'OUT' };
  }
  return inPlay;
}
