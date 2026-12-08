// The racket poses each stroke runs through.
import { swingContact } from '../../config/players.js';
import { SwingPose } from '../../gfx/character/types.js';
import { isOverheadHeight, isOverheadStyle, isServeStyle } from '../../game/shots/shots.js';
import { type Player, SwingStyle } from '../../game/types.js';

/** A racket pose of a stroke, reached `at` that share of the swing. */
type StrokeKey = { at: number; swing: SwingPose };
/** The poses of a stroke: the backswing, the hit and the follow-through, if any. */
type Stroke = readonly [back: SwingPose, hit: SwingPose, follow: SwingPose | null];
type Strokes = { forehand: Stroke; backhand: Stroke };

/** Where the follow-through ends, as a share of the swing. */
const followAt = 0.85;

/** A stroke played the same on either side. */
function oneSided(...stroke: Stroke): Strokes {
  return { forehand: stroke, backhand: stroke };
}

const lobStrokes: Strokes = {
  forehand: [SwingPose.LowBack, SwingPose.LobHit, SwingPose.LobFollow],
  backhand: [SwingPose.BackhandBack, SwingPose.BackhandHit, SwingPose.LobBackhandFollow],
};

/**
 * A serve is swung underhand, the overhead strokes above the head, a volley with a short punch, a
 * dejada with a soft touch, both without a follow-through; a lob goes from low to high.
 */
const strokes: Record<SwingStyle, Strokes> = {
  ground: {
    forehand: [SwingPose.Back, SwingPose.Hit, SwingPose.Follow],
    backhand: [SwingPose.BackhandBack, SwingPose.BackhandHit, SwingPose.BackhandFollow],
  },
  volley: {
    forehand: [SwingPose.VolleyBack, SwingPose.VolleyHit, null],
    backhand: [SwingPose.BackhandVolleyBack, SwingPose.BackhandVolleyHit, null],
  },
  serve: oneSided(SwingPose.LowBack, SwingPose.LowHit, SwingPose.Follow),
  serveSlice: oneSided(
    SwingPose.ServeSliceBack,
    SwingPose.ServeSliceHit,
    SwingPose.ServeSliceFollow,
  ),
  serveKick: oneSided(SwingPose.ServeKickBack, SwingPose.ServeKickHit, SwingPose.ServeKickFollow),
  smash: {
    forehand: [SwingPose.OverBack, SwingPose.OverHit, SwingPose.SmashFollow],
    backhand: [
      SwingPose.OverBackhandBack,
      SwingPose.OverBackhandHit,
      SwingPose.SmashBackhandFollow,
    ],
  },
  bandeja: {
    forehand: [SwingPose.OverBack, SwingPose.BandejaHit, SwingPose.BandejaFollow],
    backhand: [
      SwingPose.OverBackhandBack,
      SwingPose.BandejaBackhandHit,
      SwingPose.BandejaBackhandFollow,
    ],
  },
  vibora: {
    forehand: [SwingPose.ViboraBack, SwingPose.ViboraHit, SwingPose.ViboraFollow],
    backhand: [
      SwingPose.ViboraBackhandBack,
      SwingPose.ViboraBackhandHit,
      SwingPose.ViboraBackhandFollow,
    ],
  },
  rulo: {
    forehand: [SwingPose.OverBack, SwingPose.OverHit, SwingPose.RuloFollow],
    backhand: [SwingPose.OverBackhandBack, SwingPose.OverBackhandHit, SwingPose.RuloBackhandFollow],
  },
  lob: lobStrokes,
  dejada: {
    forehand: [SwingPose.VolleyBack, SwingPose.DejadaHit, null],
    backhand: [SwingPose.BackhandVolleyBack, SwingPose.BackhandDejadaHit, null],
  },
  contrapared: lobStrokes,
  slice: {
    forehand: [SwingPose.SliceBack, SwingPose.SliceHit, SwingPose.SliceFollow],
    backhand: [
      SwingPose.SliceBackhandBack,
      SwingPose.SliceBackhandHit,
      SwingPose.SliceBackhandFollow,
    ],
  },
  chiquita: {
    forehand: [SwingPose.ChiquitaBack, SwingPose.ChiquitaHit, SwingPose.ChiquitaFollow],
    backhand: [
      SwingPose.ChiquitaBackhandBack,
      SwingPose.ChiquitaBackhandHit,
      SwingPose.ChiquitaBackhandFollow,
    ],
  },
  bajada: {
    forehand: [SwingPose.BajadaBack, SwingPose.BajadaHit, SwingPose.BajadaFollow],
    backhand: [
      SwingPose.BajadaBackhandBack,
      SwingPose.BajadaBackhandHit,
      SwingPose.BajadaBackhandFollow,
    ],
  },
  gancho: {
    forehand: [SwingPose.GanchoBack, SwingPose.GanchoHit, SwingPose.GanchoFollow],
    backhand: [
      SwingPose.GanchoBackhandBack,
      SwingPose.GanchoBackhandHit,
      SwingPose.GanchoBackhandFollow,
    ],
  },
  porCuatro: {
    forehand: [SwingPose.OverBack, SwingPose.OverHit, SwingPose.PorCuatroFollow],
    backhand: [
      SwingPose.OverBackhandBack,
      SwingPose.OverBackhandHit,
      SwingPose.PorCuatroBackhandFollow,
    ],
  },
};

const tweenerKeys: StrokeKey[] = [
  { at: 0, swing: SwingPose.TweenerBack },
  { at: swingContact, swing: SwingPose.TweenerHit },
  { at: followAt, swing: SwingPose.TweenerFollow },
];

/** The player's swing is played between the legs: not a serve, nor overhead, nor off the own glass. */
export function isTweenerSwing({ isTweener, swingStyle }: Player): boolean {
  const isOther = isServeStyle(swingStyle) || isOverheadStyle(swingStyle);
  return isTweener && !isOther && swingStyle !== SwingStyle.Contrapared;
}

/** The poses of the player's current or last swing. */
export function swingKeysOf(player: Player): StrokeKey[] {
  if (isTweenerSwing(player)) {
    return tweenerKeys;
  }
  return strokeKeysOf(player.swingStyle, player.isBackhand, player.contactZ);
}

/**
 * The stroke from the backswing through the hit at the contact to the follow-through, if any. A
 * lob or the like at a ball up high is taken back and meets it overhead.
 */
export function strokeKeysOf(
  style: SwingStyle,
  isBackhand: boolean,
  contactZ: number,
): StrokeKey[] {
  // Facing the own glass, the sides of the body change places.
  const isAcross = isBackhand !== (style === SwingStyle.Contrapared);
  const side = isAcross ? 'backhand' : 'forehand';
  const [ownBack, ownHit, follow] = strokes[style][side];
  const isLifted = isOverheadHeight(contactZ) && !isOverheadStyle(style);
  const [back, hit] = isLifted ? strokes.smash[side] : [ownBack, ownHit];
  const keys = [
    { at: 0, swing: back },
    { at: swingContact, swing: hit },
  ];
  return follow ? [...keys, { at: followAt, swing: follow }] : keys;
}
