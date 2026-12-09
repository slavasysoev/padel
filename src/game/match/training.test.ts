import { beforeEach, describe, expect, it } from 'vitest';
import { Arena, arenaChoices } from '../../config/arenas.js';
import { centerX, netY } from '../../config/court.js';
import { prediction } from '../../config/physics.js';
import { hitMaxZ, human } from '../../config/players.js';
import { humanAim, serve } from '../../config/shots.js';
import { lessonRepeats, lessons, trainingPause, type Lesson } from '../../config/training.js';
import { motion } from '../../config/render.js';
import { isBesideCourt, distanceToNet, handSignOf } from '../geometry.js';
import { startMatch } from './match.js';
import { canContinue } from './menu.js';
import { stepBall } from '../ball/physics.js';
import { launchBall, type ShotPlan } from '../ball/power.js';
import { onBallEvent } from '../rules/rally.js';
import { resolvePending } from '../rules/scoring.js';
import { rallyAimX, rallyPlan, shotTrajectory, swingStyleOf } from '../shots/shots.js';
import { ball, matchState, menuState, rallyState, trainingState } from '../state.js';
import {
  changeLesson,
  feedBall,
  finishAttempt,
  isBallSettled,
  judgeAttempt,
  resolveAttempt,
} from './training.js';
import { update } from './update.js';
import { GameMode, Phase, PhysicsEventType, type Ball, Team } from '../types.js';

/** The ball must stay where the stroke can be played at least this long, s. */
const minWindow = 0.1;
/** How far from the body the racket still meets the ball, m. */
const reach = 1;
const powerSteps = 40;

/** Whether some power sends the shot onto the opponent's floor, not into their glass or the net. */
function canLandIn(plan: ShotPlan): boolean {
  for (let step = 0; step <= powerSteps; step++) {
    const probe = { ...plan.from };
    launchBall(probe, plan, step / powerSteps, 0);
    for (let time = 0; time < prediction.interceptSteps; time++) {
      const events = stepBall(probe, prediction.stepTime);
      const floor = events.find((event) => event.type === PhysicsEventType.Floor);
      if (floor) {
        if (floor.courtHalf === Team.Second) {
          return true;
        }
        break;
      }
      if (events.some((event) => event.wallHit && probe.y < netY)) {
        break;
      }
    }
  }
  return false;
}

/** For how long of the fed ball's flight the lesson's keys play its stroke into the court, s. */
function strokeWindow(lesson: Lesson): number {
  const [player] = matchState.players;
  const start = { x: player.x, y: player.y };
  const probe: Ball = { ...ball };
  if (!lesson.feed) {
    return 0;
  }
  feedBall(lesson.feed, probe);
  let bounces = 0;
  let isOffBackGlass = false;
  let window = 0;
  for (let step = 1; step < prediction.interceptSteps && bounces < 2; step++) {
    for (const event of stepBall(probe, prediction.stepTime)) {
      if (event.type === PhysicsEventType.Floor) {
        bounces++;
      } else if (event.wallHit && bounces > 0) {
        isOffBackGlass = true;
      }
    }
    const run = human.speedX * step * prediction.stepTime + reach;
    const isReachable = Math.hypot(probe.x - start.x, probe.y - start.y) < run;
    if (probe.y <= netY || probe.z > hitMaxZ || !isReachable || bounces >= 2) {
      continue;
    }
    const { isLob, arc, isSlice } = lesson.keys;
    const trajectory = shotTrajectory(isLob, arc, isSlice, {
      z: probe.z,
      netDistance: distanceToNet(probe.y),
      isOffBackGlass,
      isBesideCourt: isBesideCourt(probe.x),
    });
    if (swingStyleOf(trajectory, bounces === 0) !== lesson.style) {
      continue;
    }
    const aimX = lesson.needsSide ? rallyAimX(1) : centerX;
    if (canLandIn(rallyPlan({ ...probe }, player, trajectory, aimX, humanAim.depth))) {
      window += prediction.stepTime;
    }
  }
  return window;
}

beforeEach(() => {
  menuState.arenaIndex = arenaChoices.indexOf(Arena.Club);
  startMatch(GameMode.Training, false);
});

describe('every lesson fed a ball', () => {
  lessons.forEach((lesson, index) => {
    if (!lesson.feed) {
      return;
    }
    it(`${lesson.title} can be passed with its keys`, () => {
      changeLesson(index);
      resolvePending();
      expect(strokeWindow(lesson)).toBeGreaterThanOrEqual(minWindow);
    });
  });
});

describe('the training', () => {
  const pass = (): void => {
    matchState.phase = Phase.Rally;
    rallyState.lastShotStyle = lessons[trainingState.lessonIndex].style;
    ball.x = 1;
    judgeAttempt();
    resolvePending();
  };

  it('moves to the next lesson after enough passed strokes, the score untouched', () => {
    resolvePending();
    for (let attempt = 0; attempt < lessonRepeats; attempt++) {
      pass();
    }
    expect(trainingState.lessonIndex).toBe(1);
    expect(trainingState.successes).toBe(0);
    expect(matchState.points).toEqual([0, 0]);
  });

  it('offers no way to continue once the last lesson is passed', () => {
    changeLesson(lessons.length - 1);
    resolvePending();
    expect(canContinue()).toBe(true);
    trainingState.successes = lessonRepeats;
    resolveAttempt();
    expect(canContinue()).toBe(false);
  });

  it('does not count a wrong stroke or a fault', () => {
    resolvePending();
    rallyState.lastShotStyle = 'lob';
    matchState.phase = Phase.Rally;
    judgeAttempt();
    resolvePending();
    finishAttempt('NET');
    expect(trainingState.successes).toBe(0);
  });

  it('places the player and waits before the feed', () => {
    changeLesson(1);
    resolvePending();
    const [player] = matchState.players;
    expect(matchState.phase).toBe(Phase.TrainingPause);
    expect(distanceToNet(player.y)).toBeCloseTo(lessons[1].startFromNet);
    resolvePending();
    expect(matchState.phase).toBe(Phase.Rally);
  });

  it('holds the ball still in the feeder hand before the feed, everyone waiting', () => {
    changeLesson(1);
    resolvePending();
    const [player, bot] = matchState.players;
    const held = { x: ball.x, y: ball.y, z: ball.z };
    const placed = [player, bot].map(({ x, y }) => ({ x, y }));
    update(0.1);
    expect(ball).toMatchObject(held);
    expect([player, bot].map(({ x, y }) => ({ x, y }))).toEqual(placed);
    expect(ball.x).toBeCloseTo(bot.x + handSignOf(bot) * serve.holdSide);
    expect(ball.z).toBe(serve.holdZ);
  });

  it('lets the judged ball bounce until it settles, then starts the next attempt', () => {
    changeLesson(1);
    resolvePending();
    resolvePending();
    Object.assign(ball, { z: 0.5, velocityX: 0, velocityY: 3, velocityZ: 2 });
    rallyState.lastShotStyle = lessons[1].style;
    judgeAttempt();
    const landed = { y: ball.y };
    const attemptsOver = trainingState.attemptsOver;
    update(0.1);
    expect(matchState.pendingResult?.kind).toBe('landing');
    expect(ball.y).not.toBe(landed.y);
    let time = 0;
    while (matchState.pendingResult?.kind === 'landing' && !isBallSettled()) {
      update(0.05);
      time += 0.05;
    }
    // Settled before the longest wait, then the curtain closes.
    expect(time).toBeLessThan(trainingPause.landing);
    for (let closed = 0; closed <= motion.trainingCurtainTime; closed += 0.05) {
      update(0.05);
    }
    expect(matchState.pendingResult?.kind).toBe('feed');
    expect(trainingState.attemptsOver).toBe(attemptsOver + 1);
  });

  it('counts a fed ball played out on the other side, and not the feed itself', () => {
    changeLesson(1);
    resolvePending();
    resolvePending();
    expect(matchState.phase).toBe(Phase.Rally);
    // The feed bounces on the player's half: nothing is judged yet.
    for (let step = 0; step < prediction.interceptSteps && rallyState.bounces === 0; step++) {
      for (const event of stepBall(ball, prediction.stepTime)) {
        onBallEvent(event);
      }
    }
    expect(matchState.phase).toBe(Phase.Rally);
  });
});
