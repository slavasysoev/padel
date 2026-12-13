import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { clearRecording, endReplay, recordFrame, startReplay, updateReplay } from './replay.js';
import { makePlayer } from '../players/players.js';
import { displayState, matchState, rallyState, courtEffects } from '../state.js';
import { Ability, GameEventKind, Team } from '../types.js';

describe('replay', () => {
  beforeEach(() => {
    matchState.players = [
      makePlayer({
        team: Team.First,
        indexInTeam: 0,
        difficulty: difficulties[0],
        hasPartner: true,
      }),
    ];
    clearRecording();
    displayState.events.length = 0;
    rallyState.lastShotAbility = null;
    courtEffects.decoy = null;
  });

  it('plays back what the ball struck and the shot it was hit with', () => {
    const bounce = { kind: GameEventKind.Floor, x: 3, y: 4, z: 0 };
    recordFrame(0.1);
    rallyState.lastShotAbility = Ability.FireBall;
    displayState.events.push(bounce);
    recordFrame(0.1);
    displayState.events.length = 0;
    recordFrame(0.1);

    displayState.events.length = 0;
    startReplay();
    // The first frame was recorded before the hit.
    expect(rallyState.lastShotAbility).toBeNull();
    expect(displayState.events).toEqual([]);

    // Two frames passed in one update: the second one's event is not lost.
    updateReplay(0.4);
    expect(displayState.events).toEqual([bounce]);
    expect(rallyState.lastShotAbility).toBe(Ability.FireBall);

    endReplay();
    expect(rallyState.lastShotAbility).toBe(Ability.FireBall);
  });
});
