// What a player takes to a match: one ability of each kind.
import { randomPick } from '../../utils/random.js';
import { Ability, AbilityKind, type AbilitySlot, type Loadout } from '../types.js';

/** In the order of the player's ability keys. */
export const abilityKinds: readonly AbilityKind[] = [
  AbilityKind.Attack,
  AbilityKind.Defense,
  AbilityKind.Control,
];

const abilitiesByKind: Record<AbilityKind, readonly Ability[]> = {
  [AbilityKind.Attack]: [
    Ability.PowerShot,
    Ability.CurveShot,
    Ability.HeavyShot,
    Ability.FireBall,
    Ability.Decoy,
    Ability.Berserk,
  ],
  [AbilityKind.Defense]: [
    Ability.Shield,
    Ability.LongArms,
    Ability.Dash,
    Ability.TimeSlow,
    Ability.Bubble,
    Ability.SecondWind,
  ],
  [AbilityKind.Control]: [
    Ability.Stomp,
    Ability.Freeze,
    Ability.ManaDrain,
    Ability.Silence,
    Ability.Gust,
    Ability.Anthem,
  ],
};

export function isOfKind(ability: Ability, kind: AbilityKind): boolean {
  return abilitiesByKind[kind].includes(ability);
}

/** The abilities of the kind to choose from; the anthem only for one with a partner. */
export function abilityChoices(kind: AbilityKind, hasPartner: boolean): readonly Ability[] {
  const choices = abilitiesByKind[kind];
  return hasPartner ? choices : choices.filter((ability) => ability !== Ability.Anthem);
}

function loadoutOf(pick: (kind: AbilityKind) => Ability): Loadout {
  return {
    attack: pick(AbilityKind.Attack),
    defense: pick(AbilityKind.Defense),
    control: pick(AbilityKind.Control),
  };
}

export function randomLoadout(hasPartner: boolean): Loadout {
  return loadoutOf((kind) => randomPick(abilityChoices(kind, hasPartner)));
}

/** The loadout with what can't be taken to such a match replaced by the first choice of its kind. */
export function allowedLoadout(loadout: Loadout, hasPartner: boolean): Loadout {
  return loadoutOf((kind) => {
    const choices = abilityChoices(kind, hasPartner);
    return choices.includes(loadout[kind]) ? loadout[kind] : choices[0];
  });
}

export function firstLoadout(): Loadout {
  return loadoutOf((kind) => abilitiesByKind[kind][0]);
}

export function slotsOf(loadout: Loadout): AbilitySlot[] {
  return abilityKinds.map((kind) => ({ ability: loadout[kind], cooldownRemaining: 0 }));
}
