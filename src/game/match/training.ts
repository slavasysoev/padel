// Training: the player works through the lessons of a chapter, a bot feeding the ball. Nothing is
// scored, nobody tires, and only a lesson's own ability is used.
import { cueSound } from '../sounds.js';
import { manaSpec } from '../../config/abilities.js';
import { centerX, netY } from '../../config/court.js';
import { positions, swingRemainingAfterContact } from '../../config/players.js';
import { serve } from '../../config/shots.js';
import { SoundName } from '../../config/sounds.js';
import {
  feedSpeeds,
  feedSpread,
  lessonRepeats,
  settledBallSpeed,
  trainingPause,
  trainingSideOffset,
  trainingChapters,
  type Feed,
  type Lesson,
  type Target,
  type TrainingChapter,
} from '../../config/training.js';
import { clamp, linearInterpolation } from '../../utils/math.js';
import { randomPick } from '../../utils/random.js';
import { yFromNet } from '../courtGeometry.js';
import { resetAbilitiesForPoint } from '../abilities/abilities.js';
import { renewAllGlass } from '../ball/glass.js';
import { resetForPoint } from '../players/players.js';
import { botPower, launchBall } from '../ball/power.js';
import { registerHit } from '../rules/registerHit.js';
import { placeServeBall, setupServe } from '../shots/serve.js';
import {
  pointOutcome,
  ball,
  displayState,
  isTraining,
  matchState,
  rallyState,
  trainingState,
} from '../state.js';
import { Phase, SwingStyle, type Ball, type PendingResult, Team } from '../types.js';

export function currentChapter(): TrainingChapter {
  return trainingChapters[trainingState.chapterIndex];
}

export function currentLesson(): Lesson {
  return currentChapter().lessons[trainingState.lessonIndex];
}

/** Passed strokes that pass the lesson: in a series, each of its balls once. */
export function lessonGoal(lesson: Lesson): number {
  return lesson.isSeries && lesson.feeds ? lesson.feeds.length : lessonRepeats;
}

/** The target of the next stroke: in turn, one on for each passed stroke. */
function inTurn<T>(items: readonly T[]): T {
  return items[trainingState.successes % items.length];
}

/** How far a feed strays, each in −1..1 of `feedSpread`. */
export type Stray = { aside: number; depth: number; angle: number };

export function strayFeed(feed: Feed, stray: Stray): Feed {
  const scale = feed.spread ?? 1;
  return {
    ...feed,
    aside: feed.aside + stray.aside * feedSpread.aside * scale,
    depth: feed.depth + stray.depth * feedSpread.depth * scale,
    angle: feed.angle + stray.angle * feedSpread.angle * scale,
  };
}

function randomShare(): number {
  return linearInterpolation(-1, 1, Math.random());
}

/** One of the feeds, strayed: the ball is never quite the same. */
function randomFeed(feeds: readonly Feed[]): Feed {
  const stray = { aside: randomShare(), depth: randomShare(), angle: randomShare() };
  return strayFeed(randomPick(feeds), stray);
}

/** The ring the next stroke must land in, if the lesson has any. */
export function currentTarget(): Target | null {
  const { targets } = currentLesson();
  return targets ? inTurn(targets) : null;
}

/** Where the target lies on the floor. */
export function targetSpot({ aside, depth }: Target): { x: number; y: number } {
  const [, bot] = matchState.players;
  return { x: centerX + aside, y: yFromNet(bot.team, depth) };
}

function isOnTarget(target: Target): boolean {
  const { x, y } = targetSpot(target);
  return Math.hypot(ball.x - x, ball.y - y) <= target.radius;
}

export function startTraining(): void {
  trainingState.lessonIndex = 0;
  announceLesson();
}

/** To the lesson `step` away, if there is one. */
export function changeLesson(step: number): void {
  const index = clamp(trainingState.lessonIndex + step, 0, currentChapter().lessons.length - 1);
  if (index !== trainingState.lessonIndex) {
    trainingState.lessonIndex = index;
    announceLesson();
  }
}

function pause(
  headline: string,
  reason: string,
  duration: number,
  pending: PendingResult = { kind: 'attempt' },
): void {
  matchState.phase = Phase.TrainingPause;
  matchState.pendingResult = pending;
  displayState.marks = [];
  matchState.pointPauseRemaining = duration;
  pointOutcome.headline = headline;
  pointOutcome.reason = reason;
  pointOutcome.umpireSignal = null;
  for (const player of matchState.players) {
    player.isCharging = false;
  }
}

function announceLesson(): void {
  trainingState.successes = 0;
  placePlayers();
  const number = trainingState.lessonIndex + 1;
  pause(`LESSON ${number}`, currentLesson().title, trainingPause.lesson);
}

/** The chapter's last lesson is passed: its closing screen never ends. */
export function isTrainingComplete(): boolean {
  return isTraining() && matchState.pointPauseRemaining === Infinity;
}

/** After the pause: the next attempt, or the next lesson once this one is passed. */
export function resolveAttempt(): void {
  const { title, lessons } = currentChapter();
  if (trainingState.successes < lessonGoal(currentLesson())) {
    startAttempt();
  } else if (trainingState.lessonIndex < lessons.length - 1) {
    changeLesson(1);
  } else {
    pause(`${title} COMPLETE`, 'ESC - MENU', Infinity);
  }
}

/**
 * Everyone fresh, without abilities but the lesson's, which is ready; the player at the lesson's
 * place, the bot ready to feed.
 */
function placePlayers(): void {
  const { startFromNet, feeds, ability } = currentLesson();
  for (const player of matchState.players) {
    resetForPoint(player);
    player.stamina = 1;
    player.abilities = [];
  }
  const [player, bot] = matchState.players;
  if (ability) {
    player.abilities = [{ ability, cooldownRemaining: 0 }];
  }
  player.mana = manaSpec.max;
  player.armedShot = null;
  player.x = centerX;
  player.y = yFromNet(player.team, startFromNet);
  bot.x = centerX + (feeds?.[0].fromAside ?? 0);
  bot.y = yFromNet(bot.team, feeds?.[0].fromNet ?? positions.receiverFromBaseline);
  // The bot stays where it feeds from.
  bot.homeX = bot.x;
  bot.homeY = bot.y;
}

function startAttempt(): void {
  renewAllGlass();
  matchState.faults = 0;
  const { feeds } = currentLesson();
  if (!feeds) {
    matchState.servingTeam = Team.First;
    matchState.points = [0, 0];
    setupServe();
    return;
  }
  placePlayers();
  resetAbilitiesForPoint();
  const [, bot] = matchState.players;
  placeServeBall(bot, serve.holdZ);
  ball.isOut = false;
  // The player sees where they stand before the ball comes.
  const { min, max } = trainingPause.feed;
  const wait = linearInterpolation(min, max, Math.random());
  pause('', '', wait, { kind: 'feed', feed: randomFeed(feeds), isPlaced: true });
}

/** The series goes on: the next ball comes at once, wherever the player is. */
function continueSeries(feeds: readonly Feed[]): void {
  const [, bot] = matchState.players;
  placeServeBall(bot, serve.holdZ);
  pause('', '', trainingPause.series, { kind: 'feed', feed: randomFeed(feeds), isPlaced: false });
}

/** After the pause to get ready: the bot feeds the lesson's ball. */
export function feedAttempt(feed: Feed): void {
  const [, bot] = matchState.players;
  feedBall(feed, ball);
  bot.swingRemaining = swingRemainingAfterContact;
  bot.swingStyle = SwingStyle.Ground;
  bot.swingHasHit = true;
  bot.contactZ = feed.z;
  matchState.phase = Phase.Rally;
  matchState.pendingResult = null;
  rallyState.hits = 0;
  registerHit(bot.team, false, bot);
  cueSound(SoundName.Hit);
}

/** Throws `thrown` as the feed says: the same every time. */
export function feedBall(feed: Feed, thrown: Ball): void {
  const x = centerX + (feed.fromAside ?? 0);
  Object.assign(thrown, { x, y: netY - feed.fromNet, z: feed.z, isOut: false });
  const plan = {
    from: { ...thrown },
    team: Team.Second,
    aimX: centerX + feed.aside,
    aimY: netY + feed.depth,
    trajectory: { angle: feed.angle, ...feedSpeeds, spin: 0, weight: 1 },
  } as const;
  launchBall(thrown, plan, botPower(plan, feed.depth, 0), 0);
}

/**
 * The player's ball landed where it should: it passes if it was the lesson's stroke, on its target,
 * played after the lesson's ability.
 */
export function judgeAttempt(): void {
  const lesson = currentLesson();
  const played = rallyState.lastShotStyle;
  const [player] = matchState.players;
  const target = currentTarget();
  if (lesson.style !== null && played !== lesson.style) {
    finishAttempt(`THAT WAS ${styleLabel(played)}`);
  } else if (lesson.needsSide && Math.abs(ball.x - centerX) < trainingSideOffset) {
    finishAttempt('AIM TO THE LEFT OR RIGHT SIDE');
  } else if (target && !isOnTarget(target)) {
    finishAttempt('MISSED THE TARGET');
  } else if (lesson.ability && !rallyState.abilitiesUsed.get(player)?.has(lesson.ability)) {
    finishAttempt('PRESS 1 FIRST');
  } else {
    trainingState.successes++;
    if (lesson.isSeries && lesson.feeds && trainingState.successes < lessonGoal(lesson)) {
      continueSeries(lesson.feeds);
    } else {
      finishAttempt(null);
    }
  }
}

/** `mistake` — what went wrong, and a series starts over; null — the attempt passed. */
export function finishAttempt(mistake: string | null): void {
  if (mistake !== null && currentLesson().isSeries) {
    trainingState.successes = 0;
  }
  cueSound(mistake === null ? SoundName.Win : SoundName.Lose);
  pause(mistake === null ? 'GOOD!' : 'TRY AGAIN', mistake ?? '', trainingPause.landing, {
    kind: 'landing',
  });
}

/** The judged ball has settled and the curtain closed on the attempt: the next one. */
export function endLanding(): void {
  trainingState.attemptsFinished++;
  resolveAttempt();
}

/** The ball lies on the floor, (nearly) still. */
export function isBallSettled(): boolean {
  return (
    ball.z === 0 &&
    ball.velocityZ === 0 &&
    Math.hypot(ball.velocityX, ball.velocityY) < settledBallSpeed
  );
}

function styleLabel(style: SwingStyle): string {
  if (style === SwingStyle.Ground) {
    return 'A DRIVE';
  }
  return style.replace(/[A-Z]/g, (letter) => ` ${letter}`).toUpperCase();
}
