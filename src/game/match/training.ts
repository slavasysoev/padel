// Training: the player works through the lessons, a bot feeding the ball. Nothing is scored, no
// ability is used and nobody tires.
import { playSound } from '../../audio/effects.js';
import { centerX, netY } from '../../config/court.js';
import { positions, swingRemainingAfterContact } from '../../config/players.js';
import { serve } from '../../config/shots.js';
import { SoundName } from '../../config/sounds.js';
import {
  feedSpeeds,
  lessonRepeats,
  lessons,
  settledBallSpeed,
  trainingPause,
  trainingSideOffset,
  type Feed,
  type Lesson,
} from '../../config/training.js';
import { clamp } from '../../utils/math.js';
import { yFromNet } from '../geometry.js';
import { renewAllGlass } from '../ball/glass.js';
import { resetForPoint } from '../players/players.js';
import { botPower, launchBall } from '../ball/power.js';
import { registerHit } from '../rules/rally.js';
import { placeServeBall, setupServe } from '../shots/serve.js';
import { ball, displayState, isTraining, matchState, rallyState, trainingState } from '../state.js';
import { Phase, SwingStyle, type Ball, type PendingResult, Team } from '../types.js';

export function currentLesson(): Lesson {
  return lessons[trainingState.lessonIndex];
}

export function startTraining(): void {
  trainingState.lessonIndex = 0;
  announceLesson();
}

/** To the lesson `step` away, if there is one. */
export function changeLesson(step: number): void {
  const index = clamp(trainingState.lessonIndex + step, 0, lessons.length - 1);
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
  displayState.pointHeadline = headline;
  displayState.pointReason = reason;
  displayState.umpireSignal = null;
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

/** The last lesson is passed: its closing screen never ends. */
export function isTrainingComplete(): boolean {
  return isTraining() && matchState.pointPauseRemaining === Infinity;
}

/** After the pause: the next attempt, or the next lesson once this one is passed. */
export function resolveAttempt(): void {
  if (trainingState.successes < lessonRepeats) {
    startAttempt();
  } else if (trainingState.lessonIndex < lessons.length - 1) {
    changeLesson(1);
  } else {
    pause('TRAINING COMPLETE', 'ESC - MENU', Infinity);
  }
}

/** Everyone fresh and without abilities, the player at the lesson's place, the bot ready to feed. */
function placePlayers(): void {
  const { startFromNet, feed } = currentLesson();
  for (const player of matchState.players) {
    resetForPoint(player);
    player.stamina = 1;
    player.abilities = [];
  }
  const [player, bot] = matchState.players;
  player.x = centerX;
  player.y = yFromNet(player.team, startFromNet);
  bot.x = centerX;
  bot.y = yFromNet(bot.team, feed?.fromNet ?? positions.receiverFromBaseline);
  // The bot stays where it feeds from.
  bot.homeX = bot.x;
  bot.homeY = bot.y;
}

function startAttempt(): void {
  renewAllGlass();
  matchState.faults = 0;
  const { feed } = currentLesson();
  if (!feed) {
    matchState.servingTeam = Team.First;
    matchState.points = [0, 0];
    setupServe();
    return;
  }
  placePlayers();
  const [, bot] = matchState.players;
  placeServeBall(bot, serve.holdZ);
  ball.isOut = false;
  // The player sees where they stand before the ball comes.
  pause('', '', trainingPause.feed, { kind: 'feed', feed });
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
  playSound(SoundName.Hit);
}

/** Throws `thrown` as the feed says: the same every time. */
export function feedBall(feed: Feed, thrown: Ball): void {
  Object.assign(thrown, { x: centerX, y: netY - feed.fromNet, z: feed.z, isOut: false });
  const plan = {
    from: { ...thrown },
    team: Team.Second,
    aimX: centerX + feed.aside,
    aimY: netY + feed.depth,
    trajectory: { angle: feed.angle, ...feedSpeeds, spin: 0, weight: 1 },
  } as const;
  launchBall(thrown, plan, botPower(plan, feed.depth, 0), 0);
}

/** The player's ball landed where it should: it passes if it was the lesson's stroke. */
export function judgeAttempt(): void {
  const lesson = currentLesson();
  const played = rallyState.lastShotStyle;
  if (played !== lesson.style) {
    finishAttempt(`THAT WAS ${styleLabel(played)}`);
  } else if (lesson.needsSide && Math.abs(ball.x - centerX) < trainingSideOffset) {
    finishAttempt('AIM TO THE LEFT OR RIGHT SIDE');
  } else {
    trainingState.successes++;
    finishAttempt(null);
  }
}

/** `mistake` — what went wrong; null — the attempt passed. */
export function finishAttempt(mistake: string | null): void {
  playSound(mistake === null ? SoundName.Win : SoundName.Lose);
  pause(mistake === null ? 'GOOD!' : 'TRY AGAIN', mistake ?? '', trainingPause.landing, {
    kind: 'landing',
  });
}

/** The judged ball has settled and the curtain closed on the attempt: the next one. */
export function endLanding(): void {
  trainingState.attemptsOver++;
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
