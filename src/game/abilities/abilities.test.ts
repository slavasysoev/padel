import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  abilityCost,
  bubble,
  gust,
  manaDrain,
  manaSpec,
  secondWind,
  silence,
  stomp,
} from '../../config/abilities.js';
import { humanControls } from '../../input/controls.js';
import { tapped } from '../../input/keyboard.js';
import { difficulties } from '../../config/bots.js';
import { makePlayer, runSpeedOf, updatePlayer } from '../players/players.js';
import { launchBall } from '../ball/power.js';
import { stepBall } from '../ball/physics.js';
import { centerX, netY } from '../../config/court.js';
import { lobSpec } from '../../config/shots.js';
import { yFromNet } from '../geometry.js';
import { ball, matchState, rallyState } from '../state.js';
import { Ability, Phase, type Player, Team } from '../types.js';
import {
  isAbilityReady,
  resetAbilitiesForPoint,
  updateAbilities,
  useAbility,
} from './abilities.js';
import { abilityKinds, isOfKind, randomLoadout, slotsOf } from './loadout.js';

vi.mock('../../input/keyboard.js', () => ({ tapped: vi.fn(() => false), held: () => 0 }));

let player: Player;
let opponent: Player;

beforeEach(() => {
  player = makePlayer({
    team: Team.First,
    indexInTeam: 0,
    difficulty: difficulties[0],
    hasPartner: false,
    human: { controls: humanControls, number: 1 },
  });
  player.abilities = slotsOf({
    attack: Ability.FireBall,
    defense: Ability.LongArms,
    control: Ability.ManaDrain,
  });
  player.mana = manaSpec.max;
  opponent = makePlayer({
    team: Team.Second,
    indexInTeam: 0,
    difficulty: difficulties[0],
    hasPartner: false,
  });
  matchState.players = [player, opponent];
  matchState.phase = Phase.Rally;
  resetAbilitiesForPoint();
  vi.mocked(tapped).mockReturnValue(false);
});

describe('a loadout', () => {
  it('has one ability of each kind, never the anthem without a partner', () => {
    for (let attempt = 0; attempt < 100; attempt++) {
      const loadout = randomLoadout(false);
      expect(abilityKinds.every((kind) => isOfKind(loadout[kind], kind))).toBe(true);
      expect(loadout.control).not.toBe(Ability.Anthem);
    }
  });
});

describe('the abilities of a player', () => {
  it('share the mana but cool down apart', () => {
    const [attack, defense] = player.abilities;
    useAbility(player, defense);
    expect(player.mana).toBe(manaSpec.max - abilityCost.singles.longArms);
    expect(isAbilityReady(player, defense)).toBe(false);
    expect(isAbilityReady(player, attack)).toBe(true);
    player.mana = 0;
    expect(isAbilityReady(player, attack)).toBe(false);
  });

  it('other than an attack can be used with a shot armed', () => {
    const [attack, defense] = player.abilities;
    useAbility(player, attack);
    attack.cooldownRemaining = 0;
    player.mana = manaSpec.max;
    expect(player.armedShot).toBe(Ability.FireBall);
    expect(isAbilityReady(player, attack)).toBe(false);
    expect(isAbilityReady(player, defense)).toBe(true);
  });

  it('wait for the serve to be returned', () => {
    const [attack] = player.abilities;
    rallyState.isServe = true;
    expect(isAbilityReady(player, attack)).toBe(false);
    rallyState.isServe = false;
    expect(isAbilityReady(player, attack)).toBe(true);
  });

  it.each([0, 1, 2])('are used each by its own key: %i', (index) => {
    vi.mocked(tapped).mockImplementation((codes) => codes === humanControls.abilities[index]);
    updateAbilities(0);
    expect(player.abilities.map(({ cooldownRemaining }) => cooldownRemaining > 0)).toEqual(
      [0, 1, 2].map((other) => other === index),
    );
  });
});

describe('the mana drain', () => {
  it.each([
    { cooldownRemaining: 0, taken: manaDrain.amount * manaDrain.defenseScale },
    { cooldownRemaining: 5, taken: manaDrain.amount },
  ])('takes $taken with the defense in $cooldownRemaining s', ({ cooldownRemaining, taken }) => {
    opponent.mana = manaSpec.max;
    opponent.abilities[1].cooldownRemaining = cooldownRemaining;
    useAbility(player, player.abilities[2]);
    expect(opponent.mana).toBe(manaSpec.max - taken);
  });
});

function use(ability: Ability): void {
  useAbility(player, { ability, cooldownRemaining: 0 });
}

describe('the bubble', () => {
  it('keeps the ball on its path, only slower, until the next hit', () => {
    Object.assign(ball, { x: centerX, y: netY, z: 2, velocityX: 1, velocityY: 8, velocityZ: 3 });
    Object.assign(ball, { spin: 0.3, weight: 1, isOut: false });
    const free = { ...ball };
    use(Ability.Bubble);
    stepBall(free, 0.01 * bubble.pace);
    stepBall(ball, 0.01);
    expect(ball).toEqual({ ...free, pace: bubble.pace });
    const plan = { from: ball, team: Team.First, aimX: centerX, aimY: netY, trajectory: lobSpec };
    launchBall(ball, plan, 0.5, 0);
    expect(ball.pace).toBe(1);
  });
});

describe('the second wind', () => {
  it('makes a tired frozen player fresh and fast, for a while', () => {
    const usual = runSpeedOf(player);
    player.stamina = 0;
    player.effects.slowRemaining = 2;
    use(Ability.SecondWind);
    expect(runSpeedOf(player)).toBeCloseTo(usual * secondWind.speedScale);
    updateAbilities(secondWind.time);
    expect(runSpeedOf(player)).toBeCloseTo(usual);
  });
});

describe('the silence', () => {
  it('takes the armed shot and the rage, and holds back the abilities', () => {
    opponent.armedShot = Ability.FireBall;
    opponent.effects.berserkRemaining = 3;
    opponent.abilities[0].cooldownRemaining = silence.time + 5;
    use(Ability.Silence);
    expect(opponent).toMatchObject({ armedShot: null, effects: { berserkRemaining: 0 } });
    expect(opponent.abilities.map(({ cooldownRemaining }) => cooldownRemaining)).toEqual([
      silence.time + 5,
      silence.time,
      silence.time,
    ]);
  });

  it('holds against the anthem', () => {
    const partner = makePlayer({
      team: Team.First,
      indexInTeam: 1,
      difficulty: difficulties[0],
      hasPartner: false,
    });
    matchState.players.push(partner);
    partner.silenceRemaining = 5;
    partner.abilities[0].cooldownRemaining = 20;
    use(Ability.Anthem);
    expect(partner.abilities.map(({ cooldownRemaining }) => cooldownRemaining)).toEqual([5, 5, 5]);
  });

  it('stops a stomp not landed yet', () => {
    opponent.effects.stompRemaining = stomp.windUp;
    use(Ability.Silence);
    updateAbilities(stomp.windUp);
    expect(player.effects.stunRemaining).toBe(0);
  });
});

describe('the gust', () => {
  beforeEach(() => {
    Object.assign(opponent, { x: centerX, y: yFromNet(Team.Second, 5), chaseTarget: null });
    Object.assign(ball, { x: centerX - 1, y: opponent.y });
  });

  function runGust(): void {
    use(Ability.Gust);
    while (opponent.effects.dashRemaining > 0) {
      updatePlayer(opponent, gust.time / 2);
    }
  }

  it('blows an opponent away from the ball', () => {
    runGust();
    expect(opponent.x).toBeCloseTo(centerX + gust.distance);
    expect(opponent.velocityX).toBe(0);
  });

  it('never blows them into the net', () => {
    opponent.y = yFromNet(Team.Second, 1);
    Object.assign(ball, { x: centerX, y: yFromNet(Team.Second, 4) });
    runGust();
    expect(opponent.netTouchRemaining).toBe(0);
  });

  it('does not move one about to attack', () => {
    opponent.armedShot = Ability.PowerShot;
    use(Ability.Gust);
    expect(opponent.effects.dashRemaining).toBe(0);
  });
});
