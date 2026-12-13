import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Arena, arenaChoices } from '../../config/arenas.js';
import { serviceDistance } from '../../config/court.js';
import { prediction } from '../../config/physics.js';
import { humanControls } from '../../input/controls.js';
import { endFrame, initKeyboard } from '../../input/keyboard.js';
import { serve } from '../../config/shots.js';
import { startMatch } from '../match/match.js';
import { stepBall } from '../ball/physics.js';
import { inCourtPowerRange, launchBall } from '../ball/power.js';
import {
  droppedBallZ,
  humanServeKind,
  servePlan,
  serveTurnSpeed,
  setupServe,
  updateServe,
} from './serve.js';
import { matchState, menuState, serveState } from '../state.js';
import { GameMode, PhysicsEventType, type Player, ServeKind } from '../types.js';

/** The highest the ball gets between its first and second bounce, served without spread. */
function bounceHeight(kind: ServeKind): number {
  serveState.serveKind = kind;
  const plan = servePlan();
  const range = inCourtPowerRange(plan, serviceDistance);
  const probe = { ...plan.from };
  launchBall(probe, plan, ((range?.min ?? 0) + (range?.max ?? 0)) / 2, 0);
  let bounces = 0;
  let height = 0;
  for (let step = 0; step < prediction.interceptSteps && bounces < 2; step++) {
    bounces += stepBall(probe, prediction.stepTime).filter(
      (event) => event.type === PhysicsEventType.Floor,
    ).length;
    height = bounces === 1 ? Math.max(height, probe.z) : height;
  }
  return height;
}

describe('the kinds of serve', () => {
  beforeEach(() => {
    menuState.arenaIndex = arenaChoices.indexOf(Arena.Club);
  });

  it('each have a power that lands them in the box, from either side', () => {
    startMatch(GameMode.Singles, true);
    for (const points of [0, 1]) {
      matchState.points = [points, 0];
      setupServe();
      for (const kind of Object.values(ServeKind)) {
        serveState.serveKind = kind;
        expect(inCourtPowerRange(servePlan(), serviceDistance), kind).not.toBeNull();
      }
    }
  });

  it('bounce lower sliced and higher kicked than flat', () => {
    startMatch(GameMode.Singles, true);
    setupServe();
    const flat = bounceHeight(ServeKind.Flat);
    expect(bounceHeight(ServeKind.Slice)).toBeLessThan(flat);
    expect(bounceHeight(ServeKind.Kick)).toBeGreaterThan(flat);
  });
});

describe('droppedBallZ', () => {
  it('starts at the hip, touches the floor after the drop and rises to the contact height', () => {
    expect(droppedBallZ(0)).toBeCloseTo(serve.holdZ);
    expect(droppedBallZ(serve.dropTime)).toBeCloseTo(0);
    expect(droppedBallZ(serve.dropTime + serve.riseTime)).toBeCloseTo(serve.height);
  });

  it('keeps falling during the drop and keeps rising after the bounce', () => {
    const shares = [0, 0.25, 0.5, 0.75, 1];
    const drop = shares.map((share) => droppedBallZ(share * serve.dropTime * 0.999));
    const rise = shares.map((share) => droppedBallZ(serve.dropTime + share * serve.riseTime));
    for (let index = 1; index < shares.length; index++) {
      expect(drop[index]).toBeLessThan(drop[index - 1]);
      expect(rise[index]).toBeGreaterThan(rise[index - 1]);
    }
  });

  it('waits at the contact height once risen', () => {
    expect(droppedBallZ(serve.dropTime + 2 * serve.riseTime)).toBeCloseTo(serve.height);
  });
});

describe('serveTurnSpeed', () => {
  it('starts slow so that a tap nudges the aim, and speeds up to the full speed', () => {
    expect(serveTurnSpeed(0)).toBe(serve.aimTurnSpeedStart);
    expect(serveTurnSpeed(serve.aimTurnRampTime / 2)).toBeCloseTo(
      (serve.aimTurnSpeedStart + serve.aimTurnSpeed) / 2,
    );
    expect(serveTurnSpeed(serve.aimTurnRampTime * 2)).toBe(serve.aimTurnSpeed);
  });
});

describe('the serve of a bot', () => {
  /** How often the bot kicks its first serve to a receiver with these weaknesses. */
  function kickShare(weaknesses: Player['weaknesses']): number {
    const rolls = 200;
    let kicks = 0;
    for (let roll = 0; roll < rolls; roll++) {
      setupServe();
      for (const player of matchState.players) {
        if (!player.controls) {
          player.shotHabits = {};
        }
        player.weaknesses = weaknesses;
      }
      serveState.botServeDelay = 0;
      updateServe(0.01);
      kicks += serveState.serveKind === ServeKind.Kick ? 1 : 0;
    }
    return kicks / rolls;
  }

  it('is more often the one the receiver fails to return', () => {
    startMatch(GameMode.DoublesWithBot, true);
    expect(kickShare({ serveKick: 1 })).toBeGreaterThan(kickShare({ serveFlat: 1 }) + 0.2);
  });
});

describe('humanServeKind', () => {
  let listening: AbortController;

  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
    listening = new AbortController();
    initKeyboard(vi.fn(), listening.signal);
  });

  afterEach(() => {
    endFrame();
    window.dispatchEvent(new Event('blur'));
    listening.abort();
    vi.unstubAllGlobals();
  });

  it.each([
    ['KeyZ', ServeKind.Flat],
    ['KeyX', ServeKind.Slice],
    ['KeyC', ServeKind.Kick],
  ])('picks the serve by the stroke key pressed: %s', (code, kind) => {
    window.dispatchEvent(Object.assign(new Event('keydown'), { code, repeat: false }));
    expect(humanServeKind(humanControls)).toBe(kind);
  });
});
