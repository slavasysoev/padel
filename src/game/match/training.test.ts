import { beforeEach, describe, expect, it } from 'vitest';
import { Arena, arenaChoices } from '../../config/arenas.js';
import { centerX, netY } from '../../config/court.js';
import { prediction } from '../../config/physics.js';
import { hitMaxZ, humanPlay } from '../../config/players.js';
import { humanAim, serve } from '../../config/shots.js';
import {
  lessonRepeats,
  trainingChapters,
  feedSpread,
  trainingPause,
  type Feed,
  type Lesson,
  type Target,
} from '../../config/training.js';
import { manaSpec } from '../../config/abilities.js';
import { trainingCurtainTime } from '../../config/rules.js';
import { isBesideCourt, distanceToNet, handSignOf } from '../courtGeometry.js';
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
  currentLesson,
  currentTarget,
  feedBall,
  finishAttempt,
  isBallSettled,
  judgeAttempt,
  resolveAttempt,
  strayFeed,
  targetSpot,
  type Stray,
} from './training.js';
import { update } from './update.js';
import { Ability, GameMode, Phase, PhysicsEventKind, type Ball, Team, noInput } from '../types.js';

const lessons = trainingChapters[0].lessons;

/** The ball must stay where the stroke can be played at least this long, s. */
const minWindow = 0.1;
/** How far from the body the racket still meets the ball, m. */
const reach = 1;
const powerSteps = 40;
/** The feed unstrayed and strayed every farthest way. */
const strays: Stray[] = [{ aside: 0, depth: 0, angle: 0 }];
for (const aside of [-1, 1]) {
  for (const depth of [-1, 1]) {
    for (const angle of [-1, 1]) {
      strays.push({ aside, depth, angle });
    }
  }
}

/** How far the feeder stands at least from the straight way to a target, m. */
const feederClearance = 1;

/** The distance from the point to the segment from `start` to `end`, m. */
function distanceToSegment(
  point: { x: number; y: number },
  start: { x: number; y: number },
  end: { x: number; y: number },
): number {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const along =
    ((point.x - start.x) * deltaX + (point.y - start.y) * deltaY) / (deltaX ** 2 + deltaY ** 2);
  const share = Math.min(1, Math.max(0, along));
  return Math.hypot(point.x - (start.x + deltaX * share), point.y - (start.y + deltaY * share));
}

/**
 * Whether some power sends the shot onto the opponent's floor, not into their glass or the net, and
 * into the target if there is one.
 */
function canLandIn(plan: ShotPlan, target: Target | null): boolean {
  const spot = target && { ...targetSpot(target), radius: target.radius };
  for (let step = 0; step <= powerSteps; step++) {
    const probe = { ...plan.from };
    launchBall(probe, plan, step / powerSteps, 0);
    for (let time = 0; time < prediction.interceptSteps; time++) {
      const events = stepBall(probe, prediction.stepTime);
      const floor = events.find((event) => event.kind === PhysicsEventKind.Floor);
      if (floor) {
        const isOnTarget = !spot || Math.hypot(probe.x - spot.x, probe.y - spot.y) <= spot.radius;
        if (floor.courtHalf === Team.Second && isOnTarget) {
          return true;
        }
        break;
      }
      if (events.some((event) => event.kind === PhysicsEventKind.Wall && probe.y < netY)) {
        break;
      }
    }
  }
  return false;
}

/**
 * For how long of the fed ball's flight the lesson's keys play its stroke into the court (into the
 * target, if there is one), s.
 */
function strokeWindow(lesson: Lesson, feed: Feed, target: Target | null): number {
  const [player] = matchState.players;
  const start = { x: player.x, y: player.y };
  const probe: Ball = { ...ball };
  feedBall(feed, probe);
  let bounces = 0;
  let isOffBackGlass = false;
  // Counted in steps: a sum of step times drifts below a whole number of them.
  let windowSteps = 0;
  for (let step = 1; step < prediction.interceptSteps && bounces < 2; step++) {
    for (const event of stepBall(probe, prediction.stepTime)) {
      if (event.kind === PhysicsEventKind.Floor) {
        bounces++;
      } else if (event.kind === PhysicsEventKind.Wall && bounces > 0) {
        isOffBackGlass = true;
      }
    }
    const run = humanPlay.speedX * step * prediction.stepTime + reach;
    const isReachable = Math.hypot(probe.x - start.x, probe.y - start.y) < run;
    if (probe.y <= netY || probe.z > hitMaxZ || !isReachable || bounces >= 2) {
      continue;
    }
    const trajectory = shotTrajectory(lesson.keys, {
      z: probe.z,
      netDistance: distanceToNet(probe.y),
      isOffBackGlass,
      isBesideCourt: isBesideCourt(probe.x),
    });
    if (lesson.style !== null && swingStyleOf(trajectory, bounces === 0) !== lesson.style) {
      continue;
    }
    let aimX = lesson.needsSide ? rallyAimX(1) : centerX;
    if (target) {
      aimX = rallyAimX(Math.sign(target.aside));
    }
    if (canLandIn(rallyPlan({ ...probe }, player, trajectory, aimX, humanAim.depth), target)) {
      windowSteps++;
    }
  }
  return windowSteps * prediction.stepTime;
}

function startChapter(chapterIndex: number): void {
  trainingState.chapterIndex = chapterIndex;
  startMatch(GameMode.Training, false);
}

beforeEach(() => {
  menuState.arenaIndex = arenaChoices.indexOf(Arena.Club);
  startChapter(0);
});

describe('every ball of every lesson', () => {
  trainingChapters.forEach(({ title, lessons: chapterLessons }, chapterIndex) => {
    chapterLessons.forEach((lesson, index) => {
      const { feeds, targets } = lesson;
      if (!feeds) {
        return;
      }
      // The feeds and the targets take turns together.
      const turns = Math.max(feeds.length, targets?.length ?? 0);
      for (let turn = 0; turn < turns; turn++) {
        const feed = feeds[turn % feeds.length];
        const target = targets ? targets[turn % targets.length] : null;
        it(`${title} ${lesson.title} ${turn + 1} can be passed with its keys`, () => {
          startChapter(chapterIndex);
          changeLesson(index);
          resolvePending();
          for (const stray of strays) {
            const window = strokeWindow(lesson, strayFeed(feed, stray), target);
            expect(window, JSON.stringify(stray)).toBeGreaterThanOrEqual(minWindow);
          }
          if (target) {
            const [player, feeder] = matchState.players;
            const way = distanceToSegment(feeder, player, targetSpot(target));
            expect(way).toBeGreaterThan(feederClearance);
          }
        });
      }
    });
  });
});

describe('the training', () => {
  const pass = (): void => {
    matchState.phase = Phase.Rally;
    rallyState.lastShotStyle = lessons[trainingState.lessonIndex].style ?? 'ground';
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
    update(0.1, noInput);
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
    rallyState.lastShotStyle = lessons[1].style ?? 'ground';
    judgeAttempt();
    const landed = { y: ball.y };
    const attemptsFinished = trainingState.attemptsFinished;
    update(0.1, noInput);
    expect(matchState.pendingResult?.kind).toBe('landing');
    expect(ball.y).not.toBe(landed.y);
    let time = 0;
    while (matchState.pendingResult?.kind === 'landing' && !isBallSettled()) {
      update(0.05, noInput);
      time += 0.05;
    }
    // Settled before the longest wait, then the curtain closes.
    expect(time).toBeLessThan(trainingPause.landing);
    for (let closed = 0; closed <= trainingCurtainTime; closed += 0.05) {
      update(0.05, noInput);
    }
    expect(matchState.pendingResult?.kind).toBe('feed');
    expect(trainingState.attemptsFinished).toBe(attemptsFinished + 1);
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

describe('the movement and skill lessons', () => {
  const movement = trainingChapters.findIndex(({ title }) => title === 'MOVEMENT');
  const skills = trainingChapters.findIndex(({ title }) => title === 'SKILLS');

  /** The fed ball, then the player's ball landing in on the other side. */
  const playIn = (): void => {
    resolvePending();
    expect(matchState.phase).toBe(Phase.Rally);
    judgeAttempt();
  };

  it('feeds one of the balls, strayed no farther than the spread', () => {
    startChapter(movement);
    const feeds = trainingChapters[movement].lessons[0].feeds ?? [];
    resolvePending();
    const pending = matchState.pendingResult;
    const fed = pending?.kind === 'feed' ? pending.feed : null;
    const isNear = (feed: Feed): boolean =>
      fed !== null &&
      Math.abs(fed.aside - feed.aside) <= feedSpread.aside &&
      Math.abs(fed.depth - feed.depth) <= feedSpread.depth &&
      Math.abs(fed.angle - feed.angle) <= feedSpread.angle;
    expect(feeds.some(isNear)).toBe(true);
  });

  it('feeds a series ball after ball, the player running on, and starts it over after a miss', () => {
    startChapter(movement);
    const seriesIndex = trainingChapters[movement].lessons.findIndex(({ isSeries }) => isSeries);
    changeLesson(seriesIndex);
    resolvePending();
    playIn();
    expect(matchState.pendingResult).toMatchObject({ kind: 'feed', isPlaced: false });
    const [player] = matchState.players;
    player.x = 2;
    resolvePending();
    expect(player.x).toBe(2);
    finishAttempt('OUT');
    expect(trainingState.successes).toBe(0);
    resolvePending();
    expect(matchState.pendingResult).toMatchObject({ kind: 'feed', isPlaced: true });
  });

  it('passes a series once all its balls are returned in a row', () => {
    startChapter(movement);
    const lessonsOfChapter = trainingChapters[movement].lessons;
    changeLesson(lessonsOfChapter.length - 1);
    const { feeds, isSeries } = currentLesson();
    expect(isSeries).toBe(true);
    resolvePending();
    feeds?.forEach(playIn);
    resolvePending();
    expect(canContinue()).toBe(false);
  });

  it('gives the ability ready for each attempt, passing only a stroke played after it', () => {
    startChapter(skills);
    expect(currentLesson().ability).toBe(Ability.PowerShot);
    resolvePending();
    const [player] = matchState.players;
    playIn();
    expect(trainingState.successes).toBe(0);
    player.mana = 0;
    resolvePending();
    expect(player.abilities).toEqual([{ ability: Ability.PowerShot, cooldownRemaining: 0 }]);
    expect(player.mana).toBe(manaSpec.max);
    rallyState.abilitiesUsed.set(player, new Set([Ability.PowerShot]));
    playIn();
    expect(trainingState.successes).toBe(1);
  });
});

describe('the target lessons', () => {
  it('pass only a ball landing in the target', () => {
    startChapter(trainingChapters.findIndex(({ title }) => title === 'TARGETS'));
    resolvePending();
    const target = currentTarget();
    if (!target) {
      throw new Error('the lesson has no target');
    }
    const spot = targetSpot(target);
    rallyState.lastShotStyle = currentLesson().style ?? 'ground';
    resolvePending();
    Object.assign(ball, { x: spot.x + target.radius * 2, y: spot.y });
    judgeAttempt();
    expect(trainingState.successes).toBe(0);
    resolvePending();
    resolvePending();
    rallyState.lastShotStyle = currentLesson().style ?? 'ground';
    Object.assign(ball, spot);
    judgeAttempt();
    expect(trainingState.successes).toBe(1);
  });
});
