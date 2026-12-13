// The bot's choice of stroke: whether to play the ball, which shots it can play and how precisely.
import { botBehavior, botError, type BotTraits } from '../../config/bots.js';
import { bodyHit, selfDefenseDistance, sweetSpot } from '../../config/players.js';
import { porCuatro } from '../../config/shots.js';
import type { Position3D } from '../../utils/geometry.js';
import { misjudgedPower } from '../ball/power.js';
import { distanceToNet, isBesideCourt, isFlyingIntoOwnGlass } from '../courtGeometry.js';
import {
  isClimbing,
  isGanchoContact,
  isOverheadHeight,
  isOverheadStyle,
  overheadKeys,
  situationErrorScale,
  strike,
  type OverheadStyle,
} from '../shots/shots.js';
import { ball, distanceToBall, isLeftToPartner, rallyState } from '../state.js';
import { BotState, StrokeKind, SwingStyle, type BotPlayer, type Player } from '../types.js';
import { chooseShot, learnHabit, type ShotOption } from './shotChoice.js';
import { staminaErrorScale } from './stamina.js';
import { nervesScale } from './trust.js';

const { driveDepths, overheadDepths, chiquitaDepth, dejadaDepth, lobDepths, contraparedDepth } =
  botBehavior;

const groundOptions: ShotOption[] = [
  { stroke: StrokeKind.Drive, arc: 0, depths: driveDepths, trait: 'drive' },
  { stroke: StrokeKind.Drive, arc: -1, depths: driveDepths, trait: 'flatDrive' },
  { stroke: StrokeKind.Slice, arc: 0, depths: driveDepths, trait: 'slice' },
  { stroke: StrokeKind.Slice, arc: -1, depths: [chiquitaDepth], trait: 'chiquita' },
  // The same keys as a chiquita: a dejada near the net.
  { stroke: StrokeKind.Slice, arc: -1, depths: [dejadaDepth], trait: 'dejada' },
  { stroke: StrokeKind.Lob, arc: 0, depths: lobDepths, trait: 'lob' },
];
/** Off the own glass. */
const contraparedOptions: ShotOption[] = [
  { stroke: StrokeKind.Lob, arc: -1, depths: [contraparedDepth], trait: null },
];
/** Beside the court only a lob clears the wall. */
const outsideOptions: ShotOption[] = [
  { stroke: StrokeKind.Lob, arc: 0, depths: lobDepths, trait: null },
];

type OverheadOption = ShotOption & { style: OverheadStyle };

function overheadOption(style: OverheadStyle, trait: keyof BotTraits): OverheadOption {
  return { ...overheadKeys[style], depths: overheadDepths, trait, style };
}

const ganchoOption = overheadOption(SwingStyle.Gancho, 'gancho');
const porCuatroOption = overheadOption(SwingStyle.PorCuatro, 'porCuatro');
const farOverheadOptions = [
  overheadOption(SwingStyle.Smash, 'smash'),
  overheadOption(SwingStyle.Bandeja, 'bandeja'),
  overheadOption(SwingStyle.Vibora, 'vibora'),
  overheadOption(SwingStyle.Rulo, 'rulo'),
];
const overheadOptions = [...farOverheadOptions, porCuatroOption];
/** What a ball below the overhead height can be played as. */
const lowOptions: ShotOption[] = [...groundOptions, ganchoOption];

/** The overhead strokes at a ball met at `y`: a por 4 only close enough to the net. */
function overheadOptionsAt(y: number): OverheadOption[] {
  return distanceToNet(y) < porCuatro.netDistance ? overheadOptions : farOverheadOptions;
}

/** The spread of a bot's shot at a ball `distance` m from it. */
function shotError(player: Player, distance: number): number {
  return (
    player.skill.aimError *
    (botError.base + Math.abs(distance - sweetSpot) * botError.offCenter) *
    situationErrorScale() *
    staminaErrorScale(player) *
    nervesScale(player)
  );
}

/** The shot a bot getting ready for the ball at `at` would pick, were it well placed for it. */
function planShot<T extends ShotOption>(
  player: BotPlayer,
  at: Position3D,
  options: readonly T[],
): T {
  const from = { ...ball, x: at.x, y: at.y, z: at.z };
  return chooseShot(player, from, options, shotError(player, sweetSpot)).option;
}

/** The overhead stroke a bot gets ready to play at a ball met at `at`. */
export function botOverheadStyle(player: BotPlayer, at: Position3D): OverheadStyle {
  return planShot(player, at, overheadOptionsAt(at.y)).style;
}

/** A bot at the net plays a ball high and close enough as a gancho if that is its best shot. */
export function botVolleyStyle(player: BotPlayer, at: Position3D): SwingStyle {
  if (!isGanchoContact(at.z, distanceToNet(at.y))) {
    return SwingStyle.Volley;
  }
  return planShot(player, at, lowOptions) === ganchoOption ? SwingStyle.Gancho : SwingStyle.Volley;
}

/** What a bot can do with the ball as it is now. */
function shotOptions(player: Player): readonly ShotOption[] {
  // The ball got past the bot and flies into its glass: play it off the glass.
  if (isFlyingIntoOwnGlass(ball, player.team)) {
    return contraparedOptions;
  }
  if (isBesideCourt(ball.x)) {
    return outsideOptions;
  }
  // An overhead swing begun at the wind-up keeps its choice of stroke.
  const { swingStyle } = player;
  if (player.swingRemaining > 0 && isOverheadStyle(swingStyle)) {
    return [...overheadOptions, ganchoOption].filter((option) => option.style === swingStyle);
  }
  return isOverheadHeight(ball.z) ? overheadOptionsAt(ball.y) : groundOptions;
}

export function botHit(player: BotPlayer): void {
  const error = shotError(player, distanceToBall(player));
  const { option, plan, power } = chooseShot(player, ball, shotOptions(player), error);
  strike(player, option.stroke, plan, error, misjudgedPower(power, player.skill.aimError));
  if (option.trait) {
    rallyState.challenges = [option.trait];
    learnHabit(player, option, lowOptions.includes(option) ? lowOptions : overheadOptions);
  }
}

/**
 * The bot leaves a ball its partner called, lets a low rising one climb to a comfortable height,
 * and only volleys at the net or if it planned to.
 */
export function botWantsBall(player: BotPlayer): boolean {
  // A ball flying into the bot is played whatever the plan.
  if (distanceToBall(player) < selfDefenseDistance && ball.z < bodyHit.height) {
    return true;
  }
  if (isLeftToPartner(player)) {
    return false;
  }
  if (isClimbing(ball)) {
    return false;
  }
  if (rallyState.bounces >= 1) {
    return true;
  }
  if (distanceToNet(player.y) < botBehavior.volleyZone) {
    return true;
  }
  return (
    player.botState === BotState.Chase &&
    player.chaseTarget !== null &&
    player.chaseTarget.bounces === 0
  );
}
