import { beforeEach, describe, expect, it } from 'vitest';
import { difficulties } from '../../config/bots.js';
import { clearRecording, endReplay, recordFrame, startReplay, updateReplay } from './replay.js';
import { makePlayer } from '../players/players.js';
import { displayState, matchState, rallyState } from '../state.js';
import { Ability, ImpactKind, Team } from '../types.js';

describe('replay', () => {
  beforeEach(() => {
    matchState.players = [makePlayer(Team.First, 0, null, 0, difficulties[0], true)];
    clearRecording();
    displayState.impacts.length = 0;
    rallyState.lastShotAbility = null;
    rallyState.decoy = null;
  });

  it('plays back what the ball struck and the shot it was hit with', () => {
    const bounce = { kind: ImpactKind.Floor, x: 3, y: 4, z: 0 };
    recordFrame(0.1);
    rallyState.lastShotAbility = Ability.FireBall;
    displayState.impacts.push(bounce);
    recordFrame(0.1);
    displayState.impacts.length = 0;
    recordFrame(0.1);

    displayState.impacts.length = 0;
    startReplay();
    // The first frame was recorded before the hit.
    expect(rallyState.lastShotAbility).toBeNull();
    expect(displayState.impacts).toEqual([]);

    // Two frames passed in one update: the second one's impact is not lost.
    updateReplay(0.4);
    expect(displayState.impacts).toEqual([bounce]);
    expect(rallyState.lastShotAbility).toBe(Ability.FireBall);

    endReplay();
    expect(rallyState.lastShotAbility).toBe(Ability.FireBall);
  });
});
