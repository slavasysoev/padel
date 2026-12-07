import { beforeEach, describe, expect, it } from 'vitest';
import { courtWidth } from '../../config/court.js';
import { physicsClock } from '../../config/physics.js';
import { intro } from '../../config/players.js';
import { startMatch } from './match.js';
import { displayState, matchState } from '../state.js';
import { GameMode, Phase } from '../types.js';
import { update } from './update.js';
import { updateIntro } from './intro.js';

const frameTime = 1 / 60;

function runFor(seconds: number): void {
  for (let time = 0; time < seconds; time += frameTime) {
    update(frameTime);
  }
}

const isOnCourt = (): boolean => matchState.players.every(({ x }) => x > 0 && x < courtWidth);

describe('the intro before a demo match', () => {
  beforeEach(() => {
    displayState.isCrowdSeated = true;
    startMatch(GameMode.DoublesWithBot, true);
  });

  it('begins with the players beside the court', () => {
    expect(matchState.phase).toBe(Phase.Intro);
    expect(matchState.players.every(({ x }) => x < 0)).toBe(true);
  });

  it('brings them on court without running into the net', () => {
    runFor(intro.shakeAt);
    expect(isOnCourt()).toBe(true);
    expect(matchState.players.every((player) => player.netTouchRemaining === 0)).toBe(true);
  });

  it('leads to the serve', () => {
    // Then the walk to the places, with the high five on the way.
    runFor((intro.endAt + 4) / physicsClock.gameSpeed);
    expect(matchState.phase).not.toBe(Phase.Intro);
    expect(matchState.phase).not.toBe(Phase.Walk);
  });

  it('goes on while the crowd is not seated', () => {
    displayState.isCrowdSeated = false;
    updateIntro(intro.endAt * 2);
    expect(matchState.phase).toBe(Phase.Intro);
    displayState.isCrowdSeated = true;
    updateIntro(frameTime);
    expect(matchState.phase).toBe(Phase.Walk);
  });
});

describe('a match started from the menu', () => {
  it('begins with the serve, without the intro', () => {
    startMatch(GameMode.DoublesWithBot, false);
    expect(matchState.phase).toBe(Phase.Serve);
    expect(isOnCourt()).toBe(true);
  });
});
