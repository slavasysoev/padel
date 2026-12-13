// Who plays in each game mode: human or bot, and how skilled.
import {
  BotStyle,
  difficulties,
  opponentStyles,
  partnerDifficultyIndex,
} from '../../config/bots.js';
import { humanControls, type Controls } from '../../input/controls.js';
import { randomPick } from '../../utils/random.js';
import { teams } from '../courtGeometry.js';
import { makePlayer, type Human } from '../players/players.js';
import { menuState } from '../state.js';
import { GameMode, type Player } from '../types.js';

const SeatSkill = {
  Partner: 'partner',
  Opponent: 'opponent',
} as const;
type SeatSkill = (typeof SeatSkill)[keyof typeof SeatSkill];

/** A place in a team. The skill of a human seat is unused: humans move and hit by their own rules. */
type Seat = { human: Human | null; skill: SeatSkill };

function botSeat(skill: SeatSkill): Seat {
  return { human: null, skill };
}

function humanSeat(controls: Controls, number: number): Seat {
  return { human: { controls, number }, skill: SeatSkill.Partner };
}

/** Seats of each team, in the order of the pair. */
type Roster = [Seat[], Seat[]];

const demoRoster: Roster = [
  [botSeat(SeatSkill.Partner), botSeat(SeatSkill.Partner)],
  [botSeat(SeatSkill.Partner), botSeat(SeatSkill.Partner)],
];

const singlesRoster: Roster = [[humanSeat(humanControls, 1)], [botSeat(SeatSkill.Opponent)]];

const rosters: Record<GameMode, Roster> = {
  [GameMode.Singles]: singlesRoster,
  // The opponent only feeds the ball (see training.ts).
  [GameMode.Training]: singlesRoster,
  [GameMode.DoublesWithBot]: [
    [humanSeat(humanControls, 1), botSeat(SeatSkill.Partner)],
    [botSeat(SeatSkill.Opponent), botSeat(SeatSkill.Opponent)],
  ],
};

export function buildPlayers(mode: GameMode, isDemo: boolean): Player[] {
  const roster = isDemo ? demoRoster : rosters[mode];
  const firstStyle = randomPick(opponentStyles);
  const secondStyle = randomPick(opponentStyles.filter((style) => style !== firstStyle));
  const styles = [firstStyle, secondStyle];
  return teams.flatMap((team) =>
    roster[team].map((seat, indexInTeam) => {
      const difficultyIndex =
        seat.skill === SeatSkill.Partner ? partnerDifficultyIndex : menuState.difficultyIndex;
      return makePlayer({
        team,
        indexInTeam,
        difficulty: difficulties[difficultyIndex],
        hasPartner: roster[team].length > 1,
        human: seat.human,
        botStyle: seat.skill === SeatSkill.Opponent ? styles[indexInTeam] : BotStyle.Balanced,
        loadout: seat.human ? menuState.loadout : undefined,
      });
    }),
  );
}
