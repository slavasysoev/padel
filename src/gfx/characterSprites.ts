// Sprites of the players, the spectators and the umpire: a body of joints posed in 3D, turned to
// face one of sixteen ways, drawn into a pixel grid from simple shapes, outlined; the players' are
// cached per pose.
// Body space is in sprite units: x to the body's right, y up from the floor, z forward. Sprite
// space: x to the screen's right from the body's center, y down from the feet; a sprite of
// scale 1 has 1 pixel per unit.
import type { CharacterPalette } from '../config/palettes.js';
import { colors } from '../config/render.js';
import { channelsOf } from '../utils/color.js';
import { clamp, degreesToRadians, fullTurn, linearInterpolation, modulo } from '../utils/math.js';
import { contextOf, createCanvas, opaque, pixelBytes } from './canvas.js';

/** Sprite canvas size; the feet are at (originX, originY). */
export const spriteGrid = { width: 72, height: 64, originX: 36, originY: 52 };
/** Top of the head (headband included) at scale 1, sprite units above the feet. */
export const characterHeight = 38;
/** The body faces one of this many ways; a heading counts them clockwise seen from above. */
export const headingSteps = 16;
/** A quarter of a turn, in headings. */
export const quarterTurn = 4;
/** The legs step one of this many ways relative to the body: coarser than the body turns. */
export const stepWays = 8;

/**
 * Low… — the underhand serve swing, over… — the overhead bandeja and smash, volley… — the short
 * punch before the bounce, backhand… — the strokes across the body. Carry — the racket held up
 * while running or ready, raise — held high in joy or to tap rackets, droop — hanging in sorrow,
 * dive — both arms stretched up past the head (forward, as the body falls over), sprawl — the
 * arms thrown out, the body lying. Each overhead stroke has its own contact and follow-through: the
 * smash goes down across the body, the bandeja is short and open, the víbora comes from the side,
 * the rulo goes up closing the wrist, the por 4 goes steeply down, the gancho hooks round with a
 * bent arm. The slice cuts from high to low with the face open, the chiquita is a short soft push
 * from below, the bajada comes down from the shoulder; on the backhand side all of them meet the ball across the head. Lob… lifts from low to high, dejada — a soft open touch.
 * High five — the free palm reaching up forward; chest… — the fist beating the chest; point — the
 * free arm stretched ahead; slam — the racket brought down to the floor; knees… — hands on the
 * knees, catching breath; slump — hands resting, sitting; pat… — patting a partner's shoulder.
 * Dazed — the arms hanging loose, hurt — holding the body, recoil — the arms thrown back off the
 * net, wall… — braced against a wall to that side of the body, fist… — pumping the fist, lift — both hands under a trophy overhead.
 * Bounce and ball hand — the server bouncing and holding the ball in the free hand, serve back —
 * the low backswing with the ball still held out; the sliced serve is taken back higher and cuts
 * down, the kicked one is taken back lower and brushes up. Tired carry — the racket held low;
 * shoe tap… and spin… — fidgeting with it before a tense point.
 * On the backhand side the overhead strokes and the dejada have their own backswings, contacts and
 * follow-throughs. Inspect — looking at the racket after a miss.
 * Umpire far and near — the umpire's arm out toward the team at that end, up for the far one.
 * Without a racket: hold — something held up before the chest, film — a phone before the face,
 * cheer — both hands thrown up forward, so that they show side-on too, clap — hands together
 * before the chest.
 */
export const SwingPose = {
  Rest: 'rest',
  Carry: 'carry',
  Raise: 'raise',
  Droop: 'droop',
  Hold: 'hold',
  Film: 'film',
  Cheer: 'cheer',
  Clap: 'clap',
  Despair: 'despair',
  Shrug: 'shrug',
  Wipe: 'wipe',
  Bounce: 'bounce',
  BallHand: 'ballHand',
  ServeBack: 'serveBack',
  Back: 'back',
  Hit: 'hit',
  Follow: 'follow',
  BackhandBack: 'backhandBack',
  BackhandHit: 'backhandHit',
  BackhandFollow: 'backhandFollow',
  VolleyBack: 'volleyBack',
  VolleyHit: 'volleyHit',
  BackhandVolleyBack: 'backhandVolleyBack',
  BackhandVolleyHit: 'backhandVolleyHit',
  LowBack: 'lowBack',
  LowHit: 'lowHit',
  OverBack: 'overBack',
  OverHit: 'overHit',
  OverBackhandHit: 'overBackhandHit',
  OverBackhandBack: 'overBackhandBack',
  SmashBackhandFollow: 'smashBackhandFollow',
  BandejaBackhandHit: 'bandejaBackhandHit',
  BandejaBackhandFollow: 'bandejaBackhandFollow',
  ViboraBackhandBack: 'viboraBackhandBack',
  ViboraBackhandHit: 'viboraBackhandHit',
  ViboraBackhandFollow: 'viboraBackhandFollow',
  RuloBackhandFollow: 'ruloBackhandFollow',
  BackhandDejadaHit: 'backhandDejadaHit',
  Inspect: 'inspect',
  UmpireFar: 'umpireFar',
  UmpireNear: 'umpireNear',
  SmashFollow: 'smashFollow',
  BandejaHit: 'bandejaHit',
  BandejaFollow: 'bandejaFollow',
  ViboraBack: 'viboraBack',
  ViboraHit: 'viboraHit',
  ViboraFollow: 'viboraFollow',
  RuloFollow: 'ruloFollow',
  LobHit: 'lobHit',
  LobFollow: 'lobFollow',
  LobBackhandFollow: 'lobBackhandFollow',
  DejadaHit: 'dejadaHit',
  Dazed: 'dazed',
  Hurt: 'hurt',
  Recoil: 'recoil',
  FistLow: 'fistLow',
  FistHigh: 'fistHigh',
  Lift: 'lift',
  Dive: 'dive',
  Sprawl: 'sprawl',
  HighFive: 'highFive',
  HandshakeNear: 'handshakeNear',
  HandshakeNearDown: 'handshakeNearDown',
  HandshakeFar: 'handshakeFar',
  HandshakeFarDown: 'handshakeFarDown',
  ChestOut: 'chestOut',
  Chest: 'chest',
  Point: 'point',
  Facepalm: 'facepalm',
  Slam: 'slam',
  Hips: 'hips',
  Knees: 'knees',
  KneesDeep: 'kneesDeep',
  Slump: 'slump',
  Pat: 'pat',
  PatDown: 'patDown',
  SliceBack: 'sliceBack',
  SliceHit: 'sliceHit',
  SliceFollow: 'sliceFollow',
  SliceBackhandBack: 'sliceBackhandBack',
  SliceBackhandHit: 'sliceBackhandHit',
  SliceBackhandFollow: 'sliceBackhandFollow',
  ChiquitaBack: 'chiquitaBack',
  ChiquitaHit: 'chiquitaHit',
  ChiquitaFollow: 'chiquitaFollow',
  ChiquitaBackhandBack: 'chiquitaBackhandBack',
  ChiquitaBackhandHit: 'chiquitaBackhandHit',
  ChiquitaBackhandFollow: 'chiquitaBackhandFollow',
  BajadaBack: 'bajadaBack',
  BajadaHit: 'bajadaHit',
  BajadaFollow: 'bajadaFollow',
  BajadaBackhandBack: 'bajadaBackhandBack',
  BajadaBackhandHit: 'bajadaBackhandHit',
  BajadaBackhandFollow: 'bajadaBackhandFollow',
  PorCuatroFollow: 'porCuatroFollow',
  PorCuatroBackhandFollow: 'porCuatroBackhandFollow',
  GanchoBack: 'ganchoBack',
  GanchoHit: 'ganchoHit',
  GanchoFollow: 'ganchoFollow',
  GanchoBackhandBack: 'ganchoBackhandBack',
  GanchoBackhandHit: 'ganchoBackhandHit',
  GanchoBackhandFollow: 'ganchoBackhandFollow',
  WallFront: 'wallFront',
  WallRight: 'wallRight',
  WallBack: 'wallBack',
  WallLeft: 'wallLeft',
  ServeSliceBack: 'serveSliceBack',
  ServeSliceHit: 'serveSliceHit',
  ServeSliceFollow: 'serveSliceFollow',
  ServeKickBack: 'serveKickBack',
  ServeKickHit: 'serveKickHit',
  ServeKickFollow: 'serveKickFollow',
  TiredCarry: 'tiredCarry',
  ShoeTap: 'shoeTap',
  ShoeTapUp: 'shoeTapUp',
  SpinOpen: 'spinOpen',
  SpinClosed: 'spinClosed',
} as const;
export type SwingPose = (typeof SwingPose)[keyof typeof SwingPose];

export const Stance = {
  Stand: 'stand',
  Crouch: 'crouch',
  Lunge: 'lunge',
  DeepCrouch: 'deepCrouch',
  DeepLunge: 'deepLunge',
  Sit: 'sit',
  Kneel: 'kneel',
  Floor: 'floor',
  KneeUp: 'kneeUp',
} as const;
export type Stance = (typeof Stance)[keyof typeof Stance];

/** Walking with short steps, or running with long ones. */
export const Stride = {
  Walk: 'walk',
  Run: 'run',
} as const;
export type Stride = (typeof Stride)[keyof typeof Stride];

/** The arm without the racket: free (hanging, swinging or helping the stroke) or raised high. */
export const FreeArm = {
  Hang: 'hang',
  Up: 'up',
} as const;
export type FreeArm = (typeof FreeArm)[keyof typeof FreeArm];

/**
 * The face: a smile, a frown with the head hung, the mouth open in a shout or panting with the
 * eyes half shut, or the lips pressed tight.
 */
export const Mood = {
  Neutral: 'neutral',
  Happy: 'happy',
  Sad: 'sad',
  Shout: 'shout',
  Tired: 'tired',
  Tense: 'tense',
} as const;
export type Mood = (typeof Mood)[keyof typeof Mood];

/** Short; long down to the shoulders; tied in a ponytail; or only at the back of a bald head. */
export const HairStyle = {
  Short: 'short',
  Long: 'long',
  Ponytail: 'ponytail',
  Bald: 'bald',
} as const;
export type HairStyle = (typeof HairStyle)[keyof typeof HairStyle];

/** A cap with a visor at the front, or a sun hat with a brim all round. */
export const HatStyle = {
  Cap: 'cap',
  SunHat: 'sunHat',
} as const;
export type HatStyle = (typeof HatStyle)[keyof typeof HatStyle];

/** What the right hand holds. */
export const Held = {
  Racket: 'racket',
  Nothing: 'nothing',
  Phone: 'phone',
  Flag: 'flag',
} as const;
export type Held = (typeof Held)[keyof typeof Held];

/** How a body looks beyond the colors of its palette. */
export type Appearance = {
  /** The torso's width and depth and the shoulders' span, times a player's. */
  girth: number;
  hairStyle: HairStyle;
  /** null — bareheaded. */
  hat: { style: HatStyle; color: string } | null;
  /** Trousers of the shorts' colors down to the shoes; otherwise bare legs in socks. */
  hasTrousers: boolean;
  hasBeard: boolean;
  hasGlasses: boolean;
  held: Held;
  /** The flag's stripes from the top. */
  flagStripes: readonly string[];
};

export const playerAppearance: Appearance = {
  girth: 1,
  hairStyle: HairStyle.Short,
  hat: null,
  hasTrousers: false,
  hasBeard: false,
  hasGlasses: false,
  held: Held.Racket,
  flagStripes: [],
};

/** Where the body faces, how it steps and leans. */
export type Motion = {
  /**
   * Which way the body faces, `headingSteps` to a turn clockwise seen from above: 0 — away from
   * the camera, a quarter turn — to the screen's right, half a turn — toward the camera.
   */
  heading: number;
  /** Frame of the stride cycle, 0 to `strideCycle.frames` − 1; null — standing. */
  strideFrame: number | null;
  stride: Stride;
  /**
   * Which way the steps go relative to the body, in headings, one of `stepWays`: 0 — forward, a quarter turn
   * either way — sideways in a shuffle, more — backward.
   */
  stepHeading: number;
  /** The upper body leans forward (1), back (−1) or stays upright (0). */
  lean: number;
};
/** The racket goes toward `swingTo`, `swingBlend` 0..1 of the way. */
export type Preparation = { swingTo: SwingPose; swingBlend: number };
/** The racket goes from `swing` toward `swingTo`. */
export type SwingAndStance = Preparation & { swing: SwingPose; stance: Stance };
export type BodyPose = SwingAndStance & { freeArm: FreeArm; mood: Mood };
/**
 * The body falling over about the hips: `share` of a quarter turn, toward `way` (headings from the
 * way the body faces: 0 — forward onto the chest, a quarter turn — to its right, and so on).
 * The free hand is `brace` of the way down to the floor.
 */
export type Tumble = { share: number; way: number; brace: number };
export type CharacterPose = Motion &
  BodyPose & {
    /** Depth scale: 1 near the camera, smaller farther away. */
    scale: number;
    /** Absent — upright. */
    tumble?: Tumble;
    /** The arms' length, times the usual; absent — 1. */
    armScale?: number;
    /** The head turned beyond the body's heading, radians clockwise seen from above; absent — 0. */
    headYaw?: number;
  };

type Vector = { x: number; y: number; z: number };
type Spot = { x: number; y: number };
type Shape = { x: number; y: number; width: number; height: number };
type Oval = { x: number; y: number; radiusX: number; radiusY: number };
/** A point drawn in the sprite, and how much nearer the camera it is than the body's center. */
type Projected = Spot & { depth: number };
/** A level of the torso drawn in the sprite: its center and half its width. */
type Section = Spot & { halfWidth: number };
/** Two bones: from the root (hip, shoulder) through the joint (knee, elbow) to the end. */
type Limb = { root: Vector; joint: Vector; end: Vector };

/** Left, then right. */
const sides = [-1, 1];

/**
 * The body. Legs: hips `hipHalfWidth` from the middle, thigh and shin bones, the ankle above the
 * floor. The torso is an oval `halfWidth` across and `halfDepth` deep, the shorts and the shirt
 * between the given heights. Arms: shoulders `shoulderHalfWidth` from the middle.
 */
const body = {
  hipHeight: 11,
  hipHalfWidth: 3,
  thigh: 4.6,
  shin: 4.6,
  ankleHeight: 2,
  legThickness: 3,
  halfWidth: 6,
  halfDepth: 3.5,
  shortsBottom: 10,
  shortsTop: 16,
  shirtBottom: 15,
  shirtTop: 26,
  shoulderHeight: 24.5,
  shoulderHalfWidth: 7,
  upperArm: 5.5,
  forearm: 5.5,
  armThickness: 2,
  neck: { bottom: 25.5, top: 28.5, thickness: 3 },
  headHeight: 33.5,
};
/** The hips turn this share of the shoulders' turn in a stroke. */
const hipTurnShare = 0.5;
/** How far the shoulders and the head lean, sprite units. */
const leanShift = { shoulders: 3, head: 3.5 };
/** Which way the knees and the elbows bend, for the side 1. */
const kneePole: Vector = { x: 0.15, y: 0, z: 1 };
const elbowPole: Vector = { x: 0.6, y: -0.6, z: -0.6 };
const pumpingElbowPole: Vector = { x: 0, y: -0.3, z: -1 };
/** A limb never folds flat: its root and end stay at least this much farther apart. */
const limbMinGap = 0.01;

/** Sitting, the hips are this high above the floor under the feet: a shin and the ankle. */
export const seatHeight = body.ankleHeight + body.shin;
/** Sitting, the hips move forward so that the thighs stick out from under the belly. */
const sittingHipsForward = 1.5;

/**
 * Knees bent: the hips drop by `drop` and move `hipsForward`, the feet spread apart by `spread`
 * and both move `reach` forward; in a lunge the foot opposite the racket steps forward by `step`.
 * The foot on the racket's side is off the floor by `raise`.
 */
const stances: Record<
  Stance,
  { drop: number; hipsForward: number; spread: number; reach: number; step: number; raise?: number }
> = {
  stand: { drop: 0, hipsForward: 0, spread: 0, reach: 0, step: 0 },
  crouch: { drop: 2, hipsForward: 0, spread: 1.5, reach: 0, step: 0 },
  lunge: { drop: 2, hipsForward: 0, spread: 1, reach: 0, step: 3.5 },
  deepCrouch: { drop: 4.5, hipsForward: 0, spread: 3, reach: 0, step: 0 },
  deepLunge: { drop: 4.5, hipsForward: 0, spread: 1.5, reach: 0, step: 5 },
  sit: {
    drop: body.hipHeight - seatHeight,
    hipsForward: sittingHipsForward,
    spread: 0.5,
    reach: sittingHipsForward + body.thigh,
    step: 0,
  },
  // The knees on the floor, the shins behind.
  kneel: { drop: 6.5, hipsForward: 0, spread: 0.5, reach: -4, step: 0 },
  // Sitting on the floor, the legs ahead with the knees up.
  floor: { drop: 8, hipsForward: 0, spread: 1, reach: 7, step: 0 },
  // The knee drawn up to stamp.
  kneeUp: { drop: 1, hipsForward: 0, spread: 1, reach: 0, step: 0, raise: 6 },
};

/** The stride cycle; the legs are half a cycle apart. */
export const strideCycle = { frames: 8 };
/** Frames of the stride cycle where a foot lands. */
export const footDownFrames = [0, strideCycle.frames / 2];
/**
 * Each foot is on the floor for `stance` of the cycle, pushing back from `reach` in front of the
 * hip to `reach` behind it, then swings forward lifted up to `lift`; the body drops by `bob`
 * over the bent leg. Stepping backward the steps are `backwardReach` as long.
 */
const strides: Record<Stride, { stance: number; reach: number; lift: number; bob: number }> = {
  walk: { stance: 0.6, reach: 3, lift: 1.5, bob: 0.5 },
  run: { stance: 0.4, reach: 4.5, lift: 3.5, bob: 1 },
};
const backwardReach = 0.65;
/** The middle of a foot's time on the floor, as shares of it: the body is low over the bent leg. */
const midStance = { center: 0.5, halfLength: 0.25 };
/** A shuffle opens the feet `spread` each way, the body dropping by `drop`, and closes them with a hop of `hop`. */
const shuffle = { spread: 2.5, drop: 1, hop: 1.5 };
/**
 * The free arm running: the hand `drop` below the shoulder and `inward` of it, swinging `swing`
 * forward and back, rising by `rise` as it comes forward.
 */
const runningArm = { drop: 6.5, inward: 1, swing: 3.5, rise: 2 };
/** The free arm hanging, and raised high, for the side −1: the hand's offset from the shoulder. */
const hangingHand: Vector = { x: -0.5, y: -10, z: 0.5 };
const raisedFist = { offset: { x: -1.5, y: 10.5, z: 1 }, size: 2.5 };
/** In the ready position the free hand holds the racket's throat, this far up from the hand. */
const throatReach = 3;

const sock = { height: 2 };
/** The shoe from the heel to the toe around the ankle, `soleHeight` of it the sole; set out by `outward`. */
const shoe = { halfWidth: 1.75, heel: -1, toe: 2.5, height: 2, soleHeight: 1, outward: 0.5 };
/** Spacing of the points a solid shape is drawn with, sprite units. */
const sampleStep = 0.4;

/** Shade thresholds across the torso, u −1..1 from its left edge to the right. */
const torsoShading = { shirtLightU: -0.67, shirtShadeU: 0.58, shortsShadeU: 0.42 };
/** Front and back details show once the chest or the back turns this much toward the camera. */
const detailFacing = 0.4;
const frontNeckline: Shape = { x: -1.5, y: 0, width: 3, height: 1.2 };
const frontNecklineTip: Shape = { x: -0.5, y: 1, width: 1, height: 1 };
const frontLogo = { across: 3, height: 22.5, shape: { x: -1, y: 0, width: 2, height: 1 } };
const backCollar: Shape = { x: -2, y: 0, width: 4, height: 1 };
const backStripe = { height: 21, shape: { x: -1, y: -2, width: 2, height: 4 } };
const shortsSeam: Shape = { x: -0.5, y: -1.5, width: 1, height: 1.5 };
/** Sleeves: from `above` the shoulder down `share` of the upper arm. */
const sleeve = { above: 1, share: 0.45, thickness: 2.5 };

const head = { radiusX: 5, radiusY: 5.5 };
/**
 * The head is a ball, seen from `viewTilt` above. On its surface (unit directions in body
 * space) the hair covers it above `hairlineY`; behind `backZ` down to `napeY`; and above the
 * ears: beyond `sideX` to the side, above `sideY`, behind `sideZ`. The headband wraps it
 * between `headband` heights.
 */
const hair = {
  hairlineY: 0.62,
  backZ: 0.1,
  napeY: -0.26,
  sideX: 0.85,
  sideY: 0.1,
  sideZ: 0.4,
};
/**
 * Long hair covers the back and the sides lower down; a bald head has hair only at the back,
 * below `baldTopY`.
 */
const longHair = { napeY: -0.8, sideY: -0.5 };
const baldTopY = 0.45;
/**
 * Hair hanging from the head, sprite units from its center in body space: long hair falls down
 * the back to the shoulders, a ponytail sticks out back and down.
 */
const hairTails: Record<HairStyle, { from: Vector; to: Vector; thickness: number } | null> = {
  short: null,
  long: { from: { x: 0, y: 0, z: -3 }, to: { x: 0, y: -9, z: -3.5 }, thickness: 6 },
  ponytail: { from: { x: 0, y: 2, z: -4.5 }, to: { x: 0, y: -3, z: -7 }, thickness: 2.5 },
  bald: null,
};
const headband = { bottomY: 0.4, topY: 0.6 };
/** The beard covers the front of the head below `topY`, in head radii. */
const beard = { topY: -0.38, frontZ: 0.2 };
/**
 * The crown covers the head above `crownY`, in head radii. The brim is a flat disc `brimY` head
 * radii above the head's center and `brimRadius` wide, `brimForward` in front of the center; only
 * the part of it beyond `brimFrom` forward shows, so a cap's brim is the visor before its forehead.
 * Sprite units.
 */
const hats: Record<
  HatStyle,
  { crownY: number; brimY: number; brimRadius: number; brimForward: number; brimFrom: number }
> = {
  cap: { crownY: 0.35, brimY: 0.35, brimRadius: 4, brimForward: 3, brimFrom: 3.5 },
  sunHat: { crownY: 0.4, brimY: 0.4, brimRadius: 6.5, brimForward: 0, brimFrom: -6.5 },
};
/** Head shading thresholds on the drawn oval (u right, v down). */
const headShading = { hairLightU: -0.2, hairLightV: -0.6, cheekShadeU: 0.55 };
/** Points of the face in body space, in head radii. */
const face = {
  eyes: [
    { x: -0.4, y: 0.07, z: 0.75 },
    { x: 0.4, y: 0.07, z: 0.75 },
  ],
  mouth: { x: 0, y: -0.34, z: 0.75 },
  nose: { x: 0, y: -0.05, z: 0.95 },
  ears: [
    { x: -1, y: -0.05, z: 0 },
    { x: 1, y: -0.05, z: 0 },
  ],
};
/** How much a feature must face the camera to show; the nose sticks out only side-on. */
const featureFacing = { eye: 0.2, mouth: 0.15, ear: -0.4, noseSideU: 0.85 };
const eye: Shape = { x: -0.5, y: -1, width: 1, height: 2 };
/** Eyes narrowed in a smile or half shut when tired: their top part. */
const narrowEyeHeight = 1;
/** A dark lens over each eye, around its spot, and the bridge between them. */
const lens: Shape = { x: -1.25, y: -1, width: 2.5, height: 2 };
const bridgeHeight = 0.8;
/** The ear on the left of the head; mirrored on the right, so that both stick out. */
const ear: Shape = { x: -0.6, y: -1, width: 1, height: 2 };
const nose = { width: 1, height: 1.5, inset: 0.2 };
/** Seen from the front, the mouth around its spot. */
const frontMouths: Record<Mood, readonly Shape[]> = {
  neutral: [{ x: -0.5, y: -0.3, width: 1, height: 0.6 }],
  happy: [
    { x: -1, y: -0.2, width: 2, height: 1 },
    { x: -2, y: -1.2, width: 1, height: 1 },
    { x: 1, y: -1.2, width: 1, height: 1 },
  ],
  sad: [
    { x: -1, y: -1.2, width: 2, height: 1 },
    { x: -2, y: -0.2, width: 1, height: 1 },
    { x: 1, y: -0.2, width: 1, height: 1 },
  ],
  shout: [{ x: -1, y: -1.2, width: 2, height: 2 }],
  tired: [{ x: -0.5, y: -0.8, width: 1, height: 1.5 }],
  tense: [{ x: -1.5, y: -0.4, width: 3, height: 0.8 }],
};
/** Side-on, facing right, the mouth shows its corner: up in a smile, down in a frown. */
const profileMouth: Shape = { x: -0.75, y: -0.3, width: 1.5, height: 0.6 };
const profileMouths: Record<Mood, readonly Shape[]> = {
  neutral: [profileMouth],
  happy: [profileMouth, { x: 0.25, y: -1.2, width: 1, height: 1 }],
  sad: [profileMouth, { x: 0.25, y: 0.3, width: 1, height: 1 }],
  shout: [{ x: -0.75, y: -1.2, width: 1.5, height: 1.5 }],
  tired: [{ x: -0.5, y: -0.8, width: 1, height: 1.5 }],
  tense: [{ x: -1.25, y: -0.4, width: 2, height: 0.8 }],
};
/** The mouth is drawn side-on once its spot is this far to the side of the head. */
const profileMouthU = 0.55;
/** The head hung in sorrow, sprite units lower. */
const hungHeadDrop = 1;

/**
 * The grip from the hand to the throat, then the head: `headLength` and `headWidth` from its
 * center. Drawn, the strings turn `faceTurn` of the way to the camera.
 */
const racket = { grip: 2.5, headLength: 3.6, headWidth: 2.8, gripThickness: 1.2, faceTurn: 0.6 };
/** Inside this squared radius of the racket head are the strings, outside — the frame. */
const racketStringsRadius = 0.5;

/**
 * Held things around the hand, sprite units: a phone. A flag's pole sticks out `below` under the
 * hand and `above` over it; the cloth hangs from its top to the back.
 */
const phone: Shape = { x: -0.75, y: -3, width: 1.5, height: 2.5 };
const flag = { below: 1, above: 12, length: 7, height: 4.5 };

/** How high above the players the camera looks from, degrees. */
const viewTiltDegrees = 22;
const viewTilt = degreesToRadians(viewTiltDegrees);
/** A point nearer the camera is drawn lower by this share of how much nearer it is. */
const depthRise = Math.sin(viewTilt);

/**
 * A stroke's moment for a right-handed player, in body space with the knees straight: the
 * racket hand, which way what it holds points from it, which way the strings face, the turn of the
 * shoulders (degrees clockwise seen from above: a forehand coils with a positive turn), and the
 * free hand if the stroke moves it.
 */
type HandPose = {
  hand: Vector;
  heldDirection: Vector;
  face: Vector;
  twist: number;
  freeHand?: Vector;
};

function point(x: number, y: number, z: number): Vector {
  return { x, y, z };
}

/**
 * A body falling over turns about the hips, and sinks by `sink` as it comes to lie; the feet are
 * drawn up toward `tuck` (relative to standing) behind it, the further the more it has fallen. A hand
 * bracing on the floor is `braceReach` from the shoulder.
 */
const fallLook = {
  sink: 7,
  braceReach: 10,
  tuck: [
    { x: 0.5, y: 4, z: -3 },
    { x: 0.5, y: 4, z: -5 },
  ],
};

/** The body turned about the hips toward a horizontal direction, as far as `share` of a quarter turn. */
class Fall {
  readonly isFallen: boolean;
  private readonly axis: Vector;
  private readonly cosine: number;
  private readonly sine: number;

  constructor(readonly tumble: Tumble) {
    const way = headingAngle(tumble.way);
    const angle = (tumble.share * Math.PI) / 2;
    this.isFallen = tumble.share > 0;
    // The upright body's up (0, 1, 0) turns toward the way (sin, 0, cos).
    this.axis = point(Math.cos(way), 0, -Math.sin(way));
    this.cosine = Math.cos(angle);
    this.sine = Math.sin(angle);
  }

  /** A direction turned. */
  rotate(vector: Vector): Vector {
    return this.turnedBy(vector, this.sine);
  }

  /** What `rotate` turned into `vector`. */
  unrotate(vector: Vector): Vector {
    return this.turnedBy(vector, -this.sine);
  }

  /** A point of the upright body, where it is once fallen. */
  place(vector: Vector): Vector {
    const pivot = point(0, body.hipHeight, 0);
    const swung = add(pivot, this.rotate(subtract(vector, pivot)));
    return point(swung.x, swung.y - fallLook.sink * this.sine, swung.z);
  }

  private turnedBy(vector: Vector, sine: number): Vector {
    return add(
      add(scaled(vector, this.cosine), scaled(cross(this.axis, vector), sine)),
      scaled(this.axis, dot(this.axis, vector) * (1 - this.cosine)),
    );
  }
}

const upright: Tumble = { share: 0, way: 0, brace: 0 };

/** How high the hand is held at the top and the bottom of a shake, by the near and the far player. */
const handshakeHeights = { near: 28, nearDown: 25, far: 16, farDown: 13 };

/**
 * The free hand held out `height` up to shake. Across the net the near player is drawn lower on the
 * screen than the far one, so their hands are held higher to meet.
 */
function handshakeAt(height: number) {
  return {
    hand: { x: 7, y: 15, z: 0.5 },
    heldDirection: { x: 0.1, y: -1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -2, y: height, z: 11 },
  };
}

const handPoses: Record<SwingPose, HandPose> = {
  rest: {
    hand: { x: 7.5, y: 15, z: 1 },
    heldDirection: { x: 0.2, y: 1, z: 0.3 },
    face: { x: 0.6, y: 0, z: 0.8 },
    twist: 0,
  },
  carry: {
    hand: { x: 6, y: 17.5, z: 4.5 },
    heldDirection: { x: 0.25, y: 0.9, z: 0.35 },
    face: { x: 0.7, y: 0, z: 0.7 },
    twist: 10,
  },
  raise: {
    hand: { x: 8, y: 33, z: 1 },
    heldDirection: { x: 0.1, y: 1, z: 0 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
  },
  droop: {
    hand: { x: 7, y: 15, z: 0.5 },
    heldDirection: { x: 0.1, y: -1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
  },
  hold: {
    hand: { x: 4, y: 19, z: 5 },
    heldDirection: { x: 0, y: 1, z: 0.1 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
  },
  film: {
    hand: { x: 2, y: 30, z: 7 },
    heldDirection: { x: 0, y: 1, z: 0 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
  },
  cheer: {
    hand: { x: 4, y: 31, z: 6 },
    heldDirection: { x: 0.2, y: 1, z: 0.3 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -4, y: 31, z: 6 },
  },
  clap: {
    hand: { x: 1, y: 21, z: 6 },
    heldDirection: { x: 0, y: 1, z: 0.3 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -1, y: 21, z: 6 },
  },
  despair: {
    hand: { x: 4.5, y: 36, z: 1 },
    heldDirection: { x: 0.3, y: 1, z: 0 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -4.5, y: 36, z: 1 },
  },
  shrug: {
    hand: { x: 11, y: 21, z: 3 },
    heldDirection: { x: 0.6, y: 0.8, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -11, y: 21, z: 3 },
  },
  wipe: {
    hand: { x: 6, y: 17.5, z: 4.5 },
    heldDirection: { x: 0.25, y: 0.9, z: 0.35 },
    face: { x: 0.7, y: 0, z: 0.7 },
    twist: 10,
    freeHand: { x: -3, y: 35, z: 3 },
  },
  bounce: {
    hand: { x: 7.5, y: 15, z: 1 },
    heldDirection: { x: 0.2, y: 0.4, z: 0.9 },
    face: { x: 0.6, y: 0, z: 0.8 },
    twist: 0,
    freeHand: { x: -11.5, y: 13, z: 3 },
  },
  ballHand: {
    hand: { x: 7.5, y: 15, z: 1 },
    heldDirection: { x: 0.2, y: 0.4, z: 0.9 },
    face: { x: 0.6, y: 0, z: 0.8 },
    twist: 0,
    freeHand: { x: -11.5, y: 18, z: 4 },
  },
  back: {
    hand: { x: 10, y: 23, z: -4 },
    heldDirection: { x: 0.3, y: 1, z: -0.5 },
    face: { x: 1, y: 0, z: 0.3 },
    twist: 60,
    freeHand: { x: -2, y: 22, z: 7 },
  },
  hit: {
    hand: { x: 10, y: 18, z: 5 },
    heldDirection: { x: 1, y: 0.05, z: 0.4 },
    face: { x: 0, y: 0.1, z: 1 },
    twist: 5,
    freeHand: { x: -6, y: 20, z: 3 },
  },
  follow: {
    hand: { x: -3, y: 26, z: 8 },
    heldDirection: { x: -0.5, y: 0.6, z: -0.6 },
    face: { x: -0.3, y: 0, z: 1 },
    twist: -50,
    freeHand: { x: -7, y: 19, z: -2 },
  },
  backhandBack: {
    hand: { x: -7, y: 24, z: 1 },
    heldDirection: { x: -0.6, y: 1, z: -0.4 },
    face: { x: -1, y: 0, z: 0.2 },
    twist: -70,
    freeHand: { x: -6, y: 24, z: 3 },
  },
  backhandHit: {
    hand: { x: -5, y: 19.5, z: 8 },
    heldDirection: { x: -1, y: 0, z: 0.5 },
    face: { x: 0, y: 0.1, z: 1 },
    twist: -60,
    freeHand: { x: -9, y: 20, z: -4 },
  },
  backhandFollow: {
    hand: { x: 8, y: 27, z: 4 },
    heldDirection: { x: 0.4, y: 1, z: -0.3 },
    face: { x: 1, y: 0, z: 0.3 },
    twist: 30,
    freeHand: { x: -9, y: 20, z: -5 },
  },
  volleyBack: {
    hand: { x: 8, y: 24, z: 1 },
    heldDirection: { x: 0.3, y: 1, z: -0.2 },
    face: { x: 0.3, y: 0, z: 1 },
    twist: 30,
    freeHand: { x: -4, y: 22, z: 6 },
  },
  volleyHit: {
    hand: { x: 9, y: 24, z: 6 },
    heldDirection: { x: 0.6, y: 0.65, z: 0.5 },
    face: { x: 0, y: 0.1, z: 1 },
    twist: 10,
    freeHand: { x: -6, y: 21, z: 3 },
  },
  backhandVolleyBack: {
    hand: { x: -5, y: 24, z: 2 },
    heldDirection: { x: -0.3, y: 1, z: -0.2 },
    face: { x: -0.3, y: 0, z: 1 },
    twist: -40,
    freeHand: { x: -4, y: 24, z: 3 },
  },
  backhandVolleyHit: {
    hand: { x: -6, y: 24, z: 7 },
    heldDirection: { x: -0.6, y: 0.65, z: 0.5 },
    face: { x: 0, y: 0.1, z: 1 },
    twist: -45,
    freeHand: { x: -9, y: 20, z: -3 },
  },
  lowBack: {
    hand: { x: 9, y: 14, z: -4 },
    heldDirection: { x: 0.3, y: -0.8, z: -0.5 },
    face: { x: 1, y: 0, z: 0 },
    twist: 40,
    freeHand: { x: -2, y: 18, z: 6 },
  },
  serveBack: {
    hand: { x: 9, y: 14, z: -4 },
    heldDirection: { x: 0.3, y: -0.8, z: -0.5 },
    face: { x: 1, y: 0, z: 0 },
    twist: 40,
    freeHand: { x: -11.5, y: 18, z: 4 },
  },
  lowHit: {
    hand: { x: 9, y: 22, z: 5 },
    heldDirection: { x: 0.8, y: 0.5, z: 0.5 },
    face: { x: 0, y: 0.2, z: 1 },
    twist: 0,
    freeHand: { x: -6, y: 18, z: 2 },
  },
  overBack: {
    hand: { x: 8, y: 30, z: -3 },
    heldDirection: { x: 0.3, y: 1, z: -0.5 },
    face: { x: 1, y: 0, z: 0 },
    twist: 70,
    freeHand: { x: -5, y: 36, z: 5 },
  },
  overHit: {
    hand: { x: 6, y: 35, z: 4 },
    heldDirection: { x: 0.1, y: 1, z: 0.6 },
    face: { x: 0, y: 0.2, z: 1 },
    twist: -10,
    freeHand: { x: -7, y: 20, z: 2 },
  },
  overBackhandHit: {
    hand: { x: -2, y: 34, z: 5 },
    heldDirection: { x: -0.7, y: 0.7, z: 0.3 },
    face: { x: 0, y: 0.2, z: 1 },
    twist: -30,
    freeHand: { x: -9, y: 21, z: -1 },
  },
  overBackhandBack: {
    hand: { x: -6, y: 31, z: 0 },
    heldDirection: { x: -0.5, y: 0.9, z: -0.5 },
    face: { x: -1, y: 0, z: 0.2 },
    twist: -70,
    freeHand: { x: -9, y: 30, z: 6 },
  },
  smashBackhandFollow: {
    hand: { x: 9, y: 15, z: 8 },
    heldDirection: { x: 0.5, y: -0.8, z: 0.4 },
    face: { x: 0.3, y: -0.2, z: 1 },
    twist: 35,
    freeHand: { x: -10, y: 20, z: -3 },
  },
  bandejaBackhandHit: {
    hand: { x: -5, y: 34, z: 7 },
    heldDirection: { x: -0.7, y: 0.7, z: 0.2 },
    face: { x: 0, y: 0.6, z: 0.8 },
    twist: -45,
    freeHand: { x: -9, y: 24, z: -3 },
  },
  bandejaBackhandFollow: {
    hand: { x: 1, y: 27, z: 10 },
    heldDirection: { x: -0.2, y: 0.5, z: 0.8 },
    face: { x: 0, y: 0.6, z: 0.8 },
    twist: -10,
    freeHand: { x: -9, y: 22, z: -1 },
  },
  viboraBackhandBack: {
    hand: { x: -10, y: 28, z: -1 },
    heldDirection: { x: -0.9, y: 0.4, z: -0.4 },
    face: { x: -0.4, y: 0, z: 1 },
    twist: -90,
    freeHand: { x: -4, y: 27, z: 6 },
  },
  viboraBackhandHit: {
    hand: { x: -8, y: 35, z: 6 },
    heldDirection: { x: -0.55, y: 0.85, z: 0.2 },
    face: { x: 0.5, y: 0, z: 0.9 },
    twist: -35,
    freeHand: { x: -10, y: 21, z: -2 },
  },
  viboraBackhandFollow: {
    hand: { x: 10, y: 21, z: 7 },
    heldDirection: { x: 1, y: -0.2, z: 0.2 },
    face: { x: 0.6, y: 0, z: 0.8 },
    twist: 50,
    freeHand: { x: -10, y: 20, z: -4 },
  },
  ruloBackhandFollow: {
    hand: { x: 4, y: 35, z: 6 },
    heldDirection: { x: 0.8, y: 0.4, z: 0.4 },
    face: { x: 0, y: -0.6, z: 0.8 },
    twist: 15,
    freeHand: { x: -9, y: 20, z: -2 },
  },
  backhandDejadaHit: {
    hand: { x: -4, y: 18, z: 8 },
    heldDirection: { x: -0.8, y: 0.1, z: 0.5 },
    face: { x: 0, y: 0.9, z: 0.5 },
    twist: -35,
    freeHand: { x: -9, y: 21, z: -1 },
  },
  inspect: {
    hand: { x: 3, y: 24, z: 8 },
    heldDirection: { x: -0.3, y: 1, z: 0 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
  },
  umpireFar: {
    hand: { x: 12, y: 31, z: 6 },
    heldDirection: { x: 0.8, y: 0.5, z: 0.4 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
  },
  umpireNear: {
    hand: { x: 7.5, y: 15, z: 1 },
    heldDirection: { x: 0.2, y: 1, z: 0.3 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -12, y: 22, z: 7 },
  },
  smashFollow: {
    hand: { x: -2, y: 15, z: 8 },
    heldDirection: { x: -0.4, y: -0.8, z: 0.4 },
    face: { x: -0.3, y: -0.2, z: 1 },
    twist: -50,
    freeHand: { x: -8, y: 19, z: -2 },
  },
  bandejaHit: {
    hand: { x: 9, y: 33, z: 6 },
    heldDirection: { x: 0.5, y: 0.85, z: 0.3 },
    face: { x: 0, y: 0.6, z: 0.8 },
    twist: 20,
    freeHand: { x: -7, y: 27, z: 5 },
  },
  bandejaFollow: {
    hand: { x: 4, y: 25, z: 9 },
    heldDirection: { x: 0.4, y: 0.4, z: 0.8 },
    face: { x: 0, y: 0.6, z: 0.8 },
    twist: -5,
    freeHand: { x: -8, y: 23, z: 2 },
  },
  viboraBack: {
    hand: { x: 12, y: 28, z: -3 },
    heldDirection: { x: 0.9, y: 0.4, z: -0.4 },
    face: { x: 0.4, y: 0, z: 1 },
    twist: 85,
    freeHand: { x: -3, y: 30, z: 7 },
  },
  viboraHit: {
    hand: { x: 11, y: 33, z: 4 },
    heldDirection: { x: 0.65, y: 0.75, z: 0.2 },
    face: { x: -0.5, y: 0, z: 0.9 },
    twist: 15,
    freeHand: { x: -7, y: 22, z: 3 },
  },
  viboraFollow: {
    hand: { x: -6, y: 20, z: 7 },
    heldDirection: { x: -1, y: -0.2, z: 0.2 },
    face: { x: -0.6, y: 0, z: 0.8 },
    twist: -65,
    freeHand: { x: -9, y: 19, z: -4 },
  },
  ruloFollow: {
    hand: { x: 1, y: 35, z: 6 },
    heldDirection: { x: -0.8, y: 0.4, z: 0.4 },
    face: { x: 0, y: -0.6, z: 0.8 },
    twist: -25,
    freeHand: { x: -8, y: 20, z: 1 },
  },
  lobHit: {
    hand: { x: 10, y: 16, z: 5 },
    heldDirection: { x: 0.9, y: -0.2, z: 0.4 },
    face: { x: 0, y: 0.5, z: 0.9 },
    twist: 5,
    freeHand: { x: -6, y: 19, z: 3 },
  },
  lobFollow: {
    hand: { x: 4, y: 33, z: 7 },
    heldDirection: { x: 0, y: 1, z: 0.3 },
    face: { x: 0, y: 0.7, z: 0.6 },
    twist: -20,
    freeHand: { x: -8, y: 20, z: 0 },
  },
  lobBackhandFollow: {
    hand: { x: 7, y: 32, z: 7 },
    heldDirection: { x: 0.4, y: 1, z: 0.3 },
    face: { x: 0, y: 0.7, z: 0.6 },
    twist: 20,
    freeHand: { x: -9, y: 20, z: -4 },
  },
  dejadaHit: {
    hand: { x: 8, y: 18, z: 7 },
    heldDirection: { x: 0.8, y: 0.1, z: 0.5 },
    face: { x: 0, y: 0.9, z: 0.5 },
    twist: 10,
    freeHand: { x: -7, y: 21, z: 4 },
  },
  dazed: {
    hand: { x: 8, y: 14, z: 2 },
    heldDirection: { x: 0.4, y: -1, z: 0.1 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -8, y: 14, z: 2 },
  },
  hurt: {
    hand: { x: 2, y: 18, z: 5 },
    heldDirection: { x: 0.9, y: -0.5, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -2, y: 18, z: 5 },
  },
  recoil: {
    hand: { x: 11, y: 27, z: -1 },
    heldDirection: { x: 0.6, y: 0.8, z: -0.3 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -11, y: 27, z: -1 },
  },
  fistLow: {
    hand: { x: 7, y: 16, z: 4 },
    heldDirection: { x: 0.5, y: -0.6, z: 0.6 },
    face: { x: 0.6, y: 0, z: 0.8 },
    twist: 15,
    freeHand: { x: -5, y: 18, z: 4 },
  },
  fistHigh: {
    hand: { x: 7, y: 17, z: 4 },
    heldDirection: { x: 0.5, y: -0.6, z: 0.6 },
    face: { x: 0.6, y: 0, z: 0.8 },
    twist: -15,
    freeHand: { x: -4, y: 28, z: 7 },
  },
  lift: {
    hand: { x: 4, y: 35, z: 2 },
    heldDirection: { x: 0.8, y: -0.6, z: -0.4 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -4, y: 35, z: 2 },
  },
  dive: {
    hand: { x: 4, y: 35, z: 1 },
    heldDirection: { x: 0.2, y: 1, z: 0.1 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -4, y: 35, z: 1 },
  },
  sprawl: {
    hand: { x: 9, y: 29, z: 0 },
    heldDirection: { x: 0.8, y: 0.6, z: 0 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -9, y: 27, z: 0 },
  },
  highFive: {
    hand: { x: 7, y: 15, z: 0.5 },
    heldDirection: { x: 0.1, y: -1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -3, y: 34, z: 8 },
  },
  handshakeNear: handshakeAt(handshakeHeights.near),
  handshakeNearDown: handshakeAt(handshakeHeights.nearDown),
  handshakeFar: handshakeAt(handshakeHeights.far),
  handshakeFarDown: handshakeAt(handshakeHeights.farDown),
  chestOut: {
    hand: { x: 7, y: 15, z: 0.5 },
    heldDirection: { x: 0.1, y: -1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -6, y: 23, z: 8 },
  },
  chest: {
    hand: { x: 7, y: 15, z: 0.5 },
    heldDirection: { x: 0.1, y: -1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -1, y: 21, z: 4.5 },
  },
  point: {
    hand: { x: 7, y: 15, z: 0.5 },
    heldDirection: { x: 0.1, y: -1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -7, y: 25, z: 11 },
  },
  facepalm: {
    hand: { x: 7, y: 15, z: 0.5 },
    heldDirection: { x: 0.1, y: -1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -1, y: 34, z: 5 },
  },
  slam: {
    hand: { x: 5, y: 9, z: 8 },
    heldDirection: { x: 0.1, y: -0.8, z: 0.6 },
    face: { x: 0, y: 1, z: 0 },
    twist: -10,
  },
  hips: {
    hand: { x: 5.5, y: 15.5, z: 0 },
    heldDirection: { x: 0.3, y: -0.6, z: -0.8 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -5.5, y: 15.5, z: 0 },
  },
  knees: {
    hand: { x: 4.5, y: 13, z: 4 },
    heldDirection: { x: 0.2, y: -0.4, z: 1 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -4.5, y: 13, z: 4 },
  },
  kneesDeep: {
    hand: { x: 4.5, y: 11.5, z: 4 },
    heldDirection: { x: 0.2, y: -0.4, z: 1 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -4.5, y: 11.5, z: 4 },
  },
  slump: {
    hand: { x: 4.5, y: 17, z: 6 },
    heldDirection: { x: 0.2, y: -0.4, z: 1 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -4.5, y: 17, z: 6 },
  },
  pat: {
    hand: { x: 7, y: 15, z: 0.5 },
    heldDirection: { x: 0.1, y: -1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -4, y: 28, z: 10 },
  },
  patDown: {
    hand: { x: 7, y: 15, z: 0.5 },
    heldDirection: { x: 0.1, y: -1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -4, y: 24, z: 10 },
  },
  sliceBack: {
    hand: { x: 9, y: 28, z: -3 },
    heldDirection: { x: 0.4, y: 1, z: -0.4 },
    face: { x: 1, y: 0, z: 0.3 },
    twist: 55,
    freeHand: { x: -3, y: 24, z: 7 },
  },
  sliceHit: {
    hand: { x: 10, y: 20, z: 5 },
    heldDirection: { x: 1, y: 0.2, z: 0.4 },
    face: { x: 0, y: 0.8, z: 0.6 },
    twist: 10,
    freeHand: { x: -7, y: 21, z: 1 },
  },
  sliceFollow: {
    hand: { x: 3, y: 13, z: 10 },
    heldDirection: { x: 0.5, y: -0.2, z: 0.85 },
    face: { x: 0, y: 1, z: 0.3 },
    twist: -15,
    freeHand: { x: -9, y: 21, z: -3 },
  },
  sliceBackhandBack: {
    hand: { x: -7, y: 29, z: 0 },
    heldDirection: { x: -0.5, y: 1, z: -0.5 },
    face: { x: -1, y: 0, z: 0.3 },
    twist: -70,
    freeHand: { x: -6, y: 27, z: 3 },
  },
  sliceBackhandHit: {
    hand: { x: -5, y: 21, z: 8 },
    heldDirection: { x: -1, y: 0.2, z: 0.4 },
    face: { x: 0, y: 0.8, z: 0.6 },
    twist: -55,
    freeHand: { x: -9, y: 21, z: -4 },
  },
  sliceBackhandFollow: {
    hand: { x: 6, y: 14, z: 10 },
    heldDirection: { x: 0.3, y: -0.1, z: 0.95 },
    face: { x: 0, y: 1, z: 0.3 },
    twist: -10,
    freeHand: { x: -10, y: 22, z: -4 },
  },
  chiquitaBack: {
    hand: { x: 9, y: 15, z: 0 },
    heldDirection: { x: 0.8, y: -0.5, z: -0.2 },
    face: { x: 0.4, y: 0.2, z: 0.9 },
    twist: 30,
    freeHand: { x: -4, y: 19, z: 6 },
  },
  chiquitaHit: {
    hand: { x: 9, y: 15, z: 7 },
    heldDirection: { x: 0.9, y: -0.3, z: 0.4 },
    face: { x: 0, y: 0.5, z: 0.85 },
    twist: 5,
    freeHand: { x: -7, y: 19, z: 2 },
  },
  chiquitaFollow: {
    hand: { x: 6, y: 20, z: 9 },
    heldDirection: { x: 0.5, y: 0.2, z: 0.85 },
    face: { x: 0, y: 0.5, z: 0.85 },
    twist: -5,
    freeHand: { x: -7, y: 19, z: 1 },
  },
  chiquitaBackhandBack: {
    hand: { x: -4, y: 15, z: 3 },
    heldDirection: { x: -0.9, y: -0.5, z: -0.1 },
    face: { x: -0.4, y: 0.2, z: 0.9 },
    twist: -45,
    freeHand: { x: -8, y: 19, z: 2 },
  },
  chiquitaBackhandHit: {
    hand: { x: -4, y: 15, z: 8 },
    heldDirection: { x: -0.9, y: -0.3, z: 0.4 },
    face: { x: 0, y: 0.5, z: 0.85 },
    twist: -35,
    freeHand: { x: -9, y: 20, z: -2 },
  },
  chiquitaBackhandFollow: {
    hand: { x: 0, y: 20, z: 10 },
    heldDirection: { x: -0.4, y: 0.2, z: 0.9 },
    face: { x: 0, y: 0.5, z: 0.85 },
    twist: -15,
    freeHand: { x: -9, y: 20, z: -3 },
  },
  bajadaBack: {
    hand: { x: 10, y: 30, z: -2 },
    heldDirection: { x: 0.6, y: 0.8, z: -0.4 },
    face: { x: 0.7, y: 0, z: 0.7 },
    twist: 65,
    freeHand: { x: -4, y: 28, z: 7 },
  },
  bajadaHit: {
    hand: { x: 10, y: 22, z: 6 },
    heldDirection: { x: 0.9, y: 0.35, z: 0.3 },
    face: { x: 0, y: -0.4, z: 0.9 },
    twist: 5,
    freeHand: { x: -8, y: 20, z: 0 },
  },
  bajadaFollow: {
    hand: { x: -4, y: 15, z: 8 },
    heldDirection: { x: -0.7, y: -0.6, z: 0.3 },
    face: { x: -0.2, y: -0.5, z: 0.85 },
    twist: -55,
    freeHand: { x: -8, y: 22, z: -4 },
  },
  bajadaBackhandBack: {
    hand: { x: -8, y: 30, z: 0 },
    heldDirection: { x: -0.7, y: 0.8, z: -0.3 },
    face: { x: -0.8, y: 0, z: 0.5 },
    twist: -80,
    freeHand: { x: -7, y: 28, z: 4 },
  },
  bajadaBackhandHit: {
    hand: { x: -5, y: 23, z: 9 },
    heldDirection: { x: -0.9, y: 0.35, z: 0.3 },
    face: { x: 0, y: -0.4, z: 0.9 },
    twist: -50,
    freeHand: { x: -10, y: 20, z: -4 },
  },
  bajadaBackhandFollow: {
    hand: { x: 9, y: 15, z: 6 },
    heldDirection: { x: 0.7, y: -0.6, z: 0.3 },
    face: { x: 0.2, y: -0.5, z: 0.85 },
    twist: 35,
    freeHand: { x: -10, y: 22, z: -4 },
  },
  porCuatroFollow: {
    hand: { x: 5, y: 11, z: 10 },
    heldDirection: { x: 0, y: -0.9, z: 0.45 },
    face: { x: 0, y: -0.8, z: 0.6 },
    twist: -20,
    freeHand: { x: -9, y: 20, z: -3 },
  },
  porCuatroBackhandFollow: {
    hand: { x: 2, y: 11, z: 10 },
    heldDirection: { x: 0.2, y: -0.9, z: 0.45 },
    face: { x: 0, y: -0.8, z: 0.6 },
    twist: -10,
    freeHand: { x: -10, y: 20, z: -3 },
  },
  ganchoBack: {
    hand: { x: 11, y: 28, z: -1 },
    heldDirection: { x: 0.7, y: 0.7, z: -0.2 },
    face: { x: 0.6, y: 0, z: 0.8 },
    twist: 60,
    freeHand: { x: -5, y: 29, z: 6 },
  },
  ganchoHit: {
    hand: { x: 9, y: 32, z: 5 },
    heldDirection: { x: -0.6, y: 0.8, z: 0.2 },
    face: { x: 0, y: 0.1, z: 1 },
    twist: 15,
    freeHand: { x: -8, y: 21, z: 2 },
  },
  ganchoFollow: {
    hand: { x: -1, y: 25, z: 8 },
    heldDirection: { x: -1, y: -0.1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: -30,
    freeHand: { x: -9, y: 20, z: 0 },
  },
  ganchoBackhandBack: {
    hand: { x: -9, y: 28, z: 1 },
    heldDirection: { x: -0.9, y: 0.4, z: -0.2 },
    face: { x: -0.6, y: 0, z: 0.8 },
    twist: -75,
    freeHand: { x: -6, y: 27, z: 5 },
  },
  ganchoBackhandHit: {
    hand: { x: -4, y: 32, z: 6 },
    heldDirection: { x: 0.6, y: 0.8, z: 0.2 },
    face: { x: 0, y: 0.1, z: 1 },
    twist: -30,
    freeHand: { x: -10, y: 21, z: -1 },
  },
  ganchoBackhandFollow: {
    hand: { x: 5, y: 25, z: 8 },
    heldDirection: { x: 1, y: -0.1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 15,
    freeHand: { x: -10, y: 20, z: -2 },
  },
  wallFront: {
    hand: { x: 5, y: 24, z: 11 },
    heldDirection: { x: 0.3, y: 1, z: 0 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -5, y: 24, z: 11 },
  },
  wallRight: {
    hand: { x: 12, y: 24, z: 2 },
    heldDirection: { x: 0, y: 1, z: 0 },
    face: { x: 1, y: 0, z: 0 },
    twist: 0,
  },
  wallBack: {
    hand: { x: 10, y: 21, z: -6 },
    heldDirection: { x: 0.5, y: 0.8, z: -0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -10, y: 21, z: -6 },
  },
  wallLeft: {
    hand: { x: 6, y: 17.5, z: 4.5 },
    heldDirection: { x: 0.25, y: 0.9, z: 0.35 },
    face: { x: 0.7, y: 0, z: 0.7 },
    twist: 10,
    freeHand: { x: -12, y: 24, z: 2 },
  },
  serveSliceBack: {
    hand: { x: 10, y: 23, z: -4 },
    heldDirection: { x: 0.5, y: 0.9, z: -0.3 },
    face: { x: 0.7, y: 0.4, z: 0.5 },
    twist: 45,
    freeHand: { x: -11.5, y: 18, z: 4 },
  },
  serveSliceHit: {
    hand: { x: 9, y: 21, z: 5 },
    heldDirection: { x: 0.9, y: 0.2, z: 0.4 },
    face: { x: 0, y: 0.8, z: 0.6 },
    twist: 5,
    freeHand: { x: -7, y: 19, z: 2 },
  },
  serveSliceFollow: {
    hand: { x: 1, y: 16, z: 10 },
    heldDirection: { x: 0.4, y: -0.1, z: 0.9 },
    face: { x: 0, y: 1, z: 0.3 },
    twist: -20,
    freeHand: { x: -8, y: 20, z: -2 },
  },
  serveKickBack: {
    hand: { x: 8, y: 10, z: -3 },
    heldDirection: { x: 0.2, y: -1, z: -0.2 },
    face: { x: 1, y: 0, z: 0 },
    twist: 40,
    freeHand: { x: -11.5, y: 18, z: 4 },
  },
  serveKickHit: {
    hand: { x: 9, y: 22, z: 5 },
    heldDirection: { x: 0.9, y: 0.1, z: 0.4 },
    face: { x: 0, y: -0.3, z: 0.95 },
    twist: 0,
    freeHand: { x: -7, y: 18, z: 2 },
  },
  tiredCarry: {
    hand: { x: 6.5, y: 14.5, z: 4 },
    heldDirection: { x: 0.3, y: 0.2, z: 0.9 },
    face: { x: 0.5, y: 0.5, z: 0.6 },
    twist: 8,
  },
  shoeTap: {
    hand: { x: 6, y: 12, z: 4 },
    heldDirection: { x: -0.1, y: -1, z: 0.1 },
    face: { x: 0, y: 0, z: 1 },
    twist: 5,
  },
  shoeTapUp: {
    hand: { x: 7, y: 15, z: 5 },
    heldDirection: { x: 0.3, y: -0.9, z: 0.3 },
    face: { x: 0, y: 0, z: 1 },
    twist: 5,
  },
  spinOpen: {
    hand: { x: 5, y: 19, z: 7 },
    heldDirection: { x: 0, y: 1, z: 0.2 },
    face: { x: 0, y: 0, z: 1 },
    twist: 0,
    freeHand: { x: -1, y: 20, z: 7 },
  },
  spinClosed: {
    hand: { x: 5, y: 19, z: 7 },
    heldDirection: { x: 0, y: 1, z: 0.2 },
    face: { x: 1, y: 0, z: 0 },
    twist: 0,
    freeHand: { x: -1, y: 20, z: 7 },
  },
  serveKickFollow: {
    hand: { x: 2, y: 33, z: 6 },
    heldDirection: { x: -0.5, y: 0.8, z: 0.2 },
    face: { x: 0, y: -0.6, z: 0.8 },
    twist: -35,
    freeHand: { x: -9, y: 20, z: -2 },
  },
};

const cache = new WeakMap<CharacterPalette, Map<string, HTMLCanvasElement>>();
/**
 * Sprites kept per palette. A match shows far more poses than it reuses, so the least recently
 * drawn go: a new one takes a fraction of a millisecond to draw.
 */
const cachedSpritesPerPalette = 400;

/** Cached by the palette and the pose: a palette must belong to one appearance. */
export function characterSprite(
  palette: CharacterPalette,
  appearance: Appearance,
  pose: CharacterPose,
): HTMLCanvasElement {
  let sprites = cache.get(palette);
  if (!sprites) {
    sprites = new Map();
    cache.set(palette, sprites);
  }
  const key = [
    pose.scale,
    pose.heading,
    pose.strideFrame,
    pose.stride,
    pose.stepHeading,
    pose.swing,
    pose.swingTo,
    pose.swingBlend,
    pose.stance,
    pose.lean,
    pose.freeArm,
    pose.mood,
    pose.headYaw,
    pose.armScale,
    pose.tumble?.share,
    pose.tumble?.way,
    pose.tumble?.brace,
  ].join('|');
  let sprite = sprites.get(key);
  if (sprite) {
    // Moved to the end: the first one is the least recently drawn.
    sprites.delete(key);
  } else {
    sprite = buildCharacter(palette, appearance, pose);
  }
  sprites.set(key, sprite);
  const oldest = sprites.keys().next();
  if (sprites.size > cachedSpritesPerPalette && !oldest.done) {
    sprites.delete(oldest.value);
  }
  return sprite;
}

function add(first: Vector, second: Vector): Vector {
  return point(first.x + second.x, first.y + second.y, first.z + second.z);
}

function subtract(first: Vector, second: Vector): Vector {
  return point(first.x - second.x, first.y - second.y, first.z - second.z);
}

function scaled(vector: Vector, factor: number): Vector {
  return point(vector.x * factor, vector.y * factor, vector.z * factor);
}

function dot(first: Vector, second: Vector): number {
  return first.x * second.x + first.y * second.y + first.z * second.z;
}

function cross(first: Vector, second: Vector): Vector {
  return point(
    first.y * second.z - first.z * second.y,
    first.z * second.x - first.x * second.z,
    first.x * second.y - first.y * second.x,
  );
}

/** Of length 1; the zero vector stays zero. */
function normalized(vector: Vector): Vector {
  const length = Math.hypot(vector.x, vector.y, vector.z);
  return length > 0 ? scaled(vector, 1 / length) : vector;
}

function mix(from: Vector, to: Vector, fraction: number): Vector {
  return add(from, scaled(subtract(to, from), fraction));
}

/** Turned around the vertical axis by `angle` radians, clockwise seen from above. */
function turned(vector: Vector, angle: number): Vector {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return point(vector.x * cosine + vector.z * sine, vector.y, vector.z * cosine - vector.x * sine);
}

export function headingAngle(heading: number): number {
  return (heading * fullTurn) / headingSteps;
}

/** The head turns after something this far to either side of the body at most, headings. */
const maxHeadTurn = 3;

/**
 * The `headYaw` of a body at `heading` looking at what is (deltaX, deltaY) away across the court
 * (x to the screen's right, y toward the camera): in steps of a heading, so that the sprites repeat.
 */
export function headYawToward(heading: number, deltaX: number, deltaY: number): number {
  const toward = Math.round(Math.atan2(deltaX, -deltaY) / headingAngle(1));
  const halfTurn = headingSteps / 2;
  const turn = modulo(toward - heading + halfTurn, headingSteps);
  return headingAngle(clamp(turn - halfTurn, -maxHeadTurn, maxHeadTurn));
}

/** The body, `girth` times a player's, turned to its heading and seen by the camera. */
class View {
  private readonly cosine: number;
  private readonly sine: number;

  constructor(
    readonly angle: number,
    readonly girth: number,
    private readonly fall: Fall,
  ) {
    this.cosine = Math.cos(angle);
    this.sine = Math.sin(angle);
  }

  get isFallen(): boolean {
    return this.fall.isFallen;
  }

  /** The same body seen with a part of it (the head) turned `yaw` radians further. */
  turnedBy(yaw: number): View {
    return new View(this.angle + yaw, this.girth, this.fall);
  }

  /** A direction of the upright body (a head's feature, an offset), turned as the body has fallen. */
  rotate(vector: Vector): Vector {
    return this.fall.rotate(vector);
  }

  project(vector: Vector): Projected {
    const { across, toward } = this.toCourt(vector);
    return { x: across, y: depthRise * toward - vector.y, depth: toward };
  }

  /** The torso's oval at `center`, turned by `turn` radians beyond the heading. */
  section(center: Vector, turn: number): Section {
    const angle = this.angle + turn;
    return {
      ...this.project(center),
      halfWidth:
        this.girth * Math.hypot(body.halfWidth * Math.cos(angle), body.halfDepth * Math.sin(angle)),
    };
  }

  /** The head's surface under a spot of its oval (u right, v down, −1..1): a direction in body space. */
  headSurfaceAt(u: number, v: number): Vector {
    const outward = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    const toward = v * Math.sin(viewTilt) + outward * Math.cos(viewTilt);
    const up = -v * Math.cos(viewTilt) + outward * Math.sin(viewTilt);
    return this.fall.unrotate(
      point(u * this.cosine + toward * this.sine, up, u * this.sine - toward * this.cosine),
    );
  }

  /** Where a point of the head (body space, head radii) shows on its oval, and how much it faces the camera. */
  headSpotOf(feature: Vector): { u: number; v: number; facing: number } {
    const vector = this.fall.rotate(feature);
    const { across, toward } = this.toCourt(vector);
    const facing =
      (toward * Math.cos(viewTilt) + vector.y * Math.sin(viewTilt)) /
      Math.hypot(vector.x, vector.y, vector.z);
    return { u: across, v: toward * Math.sin(viewTilt) - vector.y * Math.cos(viewTilt), facing };
  }

  /** The direction to the camera, in body space. */
  towardCamera(): Vector {
    const level = Math.cos(viewTilt);
    return point(level * this.sine, Math.sin(viewTilt), -level * this.cosine);
  }

  /** Across the screen to the right, and toward the camera. */
  private toCourt(vector: Vector): { across: number; toward: number } {
    return {
      across: vector.x * this.cosine + vector.z * this.sine,
      toward: vector.x * this.sine - vector.z * this.cosine,
    };
  }
}

/** Each color's RGBA bytes, to put a sprite at once. */
const colorBytes = new Map<string, Uint8ClampedArray>();

function bytesOf(color: string): Uint8ClampedArray {
  let bytes = colorBytes.get(color);
  if (!bytes) {
    bytes = new Uint8ClampedArray([...channelsOf(color), opaque]);
    colorBytes.set(color, bytes);
  }
  return bytes;
}

function isInGrid(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < spriteGrid.width && y < spriteGrid.height;
}

/** Pixel grid of colors (null — transparent) with shape helpers in sprite units. */
class SpriteCanvas {
  readonly pixels: (string | null)[] = new Array<string | null>(
    spriteGrid.width * spriteGrid.height,
  ).fill(null);

  constructor(readonly scale: number) {}

  box(shape: Shape, color: string): void {
    const left = Math.round(shape.x * this.scale);
    const right = Math.max(Math.round((shape.x + shape.width) * this.scale), left + 1);
    const top = Math.round(shape.y * this.scale);
    const bottom = Math.max(Math.round((shape.y + shape.height) * this.scale), top + 1);
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        this.set(spriteGrid.originX + x, spriteGrid.originY + y, color);
      }
    }
  }

  /** Filled oval; colorAt picks the color by the position inside it (u, v in -1..1). */
  oval(oval: Oval, colorAt: (u: number, v: number) => string): void {
    const centerX = oval.x * this.scale;
    const centerY = oval.y * this.scale;
    const radiusX = oval.radiusX * this.scale;
    const radiusY = oval.radiusY * this.scale;
    for (let y = Math.floor(centerY - radiusY); y <= Math.ceil(centerY + radiusY); y++) {
      for (let x = Math.floor(centerX - radiusX); x <= Math.ceil(centerX + radiusX); x++) {
        const u = (x + 1 / 2 - centerX) / radiusX;
        const v = (y + 1 / 2 - centerY) / radiusY;
        if (u * u + v * v <= 1) {
          this.set(spriteGrid.originX + x, spriteGrid.originY + y, colorAt(u, v));
        }
      }
    }
  }

  /** A trapezoid from the `top` edge down to the `bottom` one; colorAt picks the color by u, −1..1 across it. */
  band(top: Section, bottom: Section, colorAt: (u: number) => string): void {
    const topY = top.y * this.scale;
    const bottomY = bottom.y * this.scale;
    for (let y = Math.round(topY); y < Math.round(bottomY); y++) {
      const fraction = (y + 1 / 2 - topY) / (bottomY - topY);
      const centerX = linearInterpolation(top.x, bottom.x, fraction) * this.scale;
      const halfWidth = linearInterpolation(top.halfWidth, bottom.halfWidth, fraction) * this.scale;
      for (let x = Math.floor(centerX - halfWidth); x <= Math.ceil(centerX + halfWidth); x++) {
        const u = (x + 1 / 2 - centerX) / halfWidth;
        if (Math.abs(u) <= 1) {
          this.set(spriteGrid.originX + x, spriteGrid.originY + y, colorAt(u));
        }
      }
    }
  }

  /** A stroke of square dabs from one point to another. */
  stroke(from: Spot, to: Spot, color: string, thickness = 2): void {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 2) + 1;
    for (let step = 0; step <= steps; step++) {
      const fraction = step / steps;
      this.box(
        {
          x: from.x + (to.x - from.x) * fraction - thickness / 2,
          y: from.y + (to.y - from.y) * fraction - thickness / 2,
          width: thickness,
          height: thickness,
        },
        color,
      );
    }
  }

  /**
   * A flat disc seen at an angle: `center` + `first`·s + `second`·t for s² + t² ≤ 1. colorAt
   * picks the color by s² + t² and the pixel's column and row.
   */
  disc(
    center: Spot,
    first: Spot,
    second: Spot,
    colorAt: (radius: number, column: number, row: number) => string,
  ): void {
    const determinant = first.x * second.y - first.y * second.x;
    if (determinant === 0) {
      return;
    }
    const extentX = Math.hypot(first.x, second.x);
    const extentY = Math.hypot(first.y, second.y);
    for (
      let y = Math.floor((center.y - extentY) * this.scale);
      y <= (center.y + extentY) * this.scale;
      y++
    ) {
      for (
        let x = Math.floor((center.x - extentX) * this.scale);
        x <= (center.x + extentX) * this.scale;
        x++
      ) {
        const offsetX = (x + 1 / 2) / this.scale - center.x;
        const offsetY = (y + 1 / 2) / this.scale - center.y;
        const along = (offsetX * second.y - offsetY * second.x) / determinant;
        const across = (first.x * offsetY - first.y * offsetX) / determinant;
        const radius = along * along + across * across;
        if (radius <= 1) {
          this.set(spriteGrid.originX + x, spriteGrid.originY + y, colorAt(radius, x, y));
        }
      }
    }
  }

  /** The pixel under a spot; colorAt picks its color by the pixel's column and row. */
  plot(spot: Spot, colorAt: (column: number, row: number) => string): void {
    const column = Math.floor(spot.x * this.scale);
    const row = Math.floor(spot.y * this.scale);
    this.set(spriteGrid.originX + column, spriteGrid.originY + row, colorAt(column, row));
  }

  /** The pixel under a spot, unless `depths` (by pixel) has a nearer spot there already. */
  plotNearest(spot: Projected, depths: Map<number, number>, color: string): void {
    const x = spriteGrid.originX + Math.floor(spot.x * this.scale);
    const y = spriteGrid.originY + Math.floor(spot.y * this.scale);
    const pixel = y * spriteGrid.width + x;
    if (isInGrid(x, y) && spot.depth >= (depths.get(pixel) ?? -Infinity)) {
      depths.set(pixel, spot.depth);
      this.pixels[pixel] = color;
    }
  }

  /** Every empty pixel next to a filled one becomes the outline. */
  outline(color: string): void {
    const filled = this.pixels.slice();
    const isFilled = (x: number, y: number): boolean =>
      x >= 0 &&
      y >= 0 &&
      x < spriteGrid.width &&
      y < spriteGrid.height &&
      filled[y * spriteGrid.width + x] !== null;
    for (let y = 0; y < spriteGrid.height; y++) {
      for (let x = 0; x < spriteGrid.width; x++) {
        if (
          !isFilled(x, y) &&
          (isFilled(x - 1, y) || isFilled(x + 1, y) || isFilled(x, y - 1) || isFilled(x, y + 1))
        ) {
          this.pixels[y * spriteGrid.width + x] = color;
        }
      }
    }
  }

  /** RGBA bytes, row by row. */
  toBytes(): Uint8ClampedArray<ArrayBuffer> {
    const bytes = new Uint8ClampedArray(spriteGrid.width * spriteGrid.height * pixelBytes);
    this.pixels.forEach((color, index) => {
      if (color) {
        bytes.set(bytesOf(color), index * pixelBytes);
      }
    });
    return bytes;
  }

  private set(x: number, y: number, color: string): void {
    if (isInGrid(x, y)) {
      this.pixels[y * spriteGrid.width + x] = color;
    }
  }
}

/** The body's joints for a pose, in body space. */
type Skeleton = {
  /** Left, then right: hip, knee, ankle. */
  legs: Limb[];
  /** The free left arm, then the racket arm: shoulder, elbow, hand. */
  arms: Limb[];
  heldDirection: Vector;
  racketFace: Vector;
  /** How far the hips and the shoulders turn beyond the heading, radians. */
  hipTurn: number;
  shoulderTurn: number;
  /** How far the body drops, and its upper part leans forward, sprite units. */
  drop: number;
  lean: number;
  /** The body's fall: every joint is already placed by it; the rest of the body is placed by it when drawn. */
  fall: Fall;
};

export function buildCharacter(
  palette: CharacterPalette,
  appearance: Appearance,
  pose: CharacterPose,
): HTMLCanvasElement {
  const canvas = createCanvas(spriteGrid.width, spriteGrid.height);
  const image = new ImageData(
    characterBytes(palette, appearance, pose),
    spriteGrid.width,
    spriteGrid.height,
  );
  contextOf(canvas).putImageData(image, 0, 0);
  return canvas;
}

/** The character's sprite as RGBA bytes of the sprite grid, row by row: needs no canvas. */
export function characterBytes(
  palette: CharacterPalette,
  appearance: Appearance,
  pose: CharacterPose,
): Uint8ClampedArray<ArrayBuffer> {
  const sprite = new SpriteCanvas(pose.scale);
  const fall = new Fall(pose.tumble ?? upright);
  const view = new View(headingAngle(pose.heading), appearance.girth, fall);
  drawCharacter(sprite, palette, appearance, pose, skeletonOf(pose, appearance.girth, fall), view);
  sprite.outline(colors.outline);
  return sprite.toBytes();
}

/** The free hand of a player in a pose: pixels from the feet, and how near the camera. */
export type HandSpot = Projected;

export function freeHandSpot({ girth }: Appearance, pose: CharacterPose): HandSpot {
  const fall = new Fall(pose.tumble ?? upright);
  const hand = skeletonOf(pose, girth, fall).arms[0].end;
  const { x, y, depth } = new View(headingAngle(pose.heading), girth, fall).project(hand);
  return { x: x * pose.scale, y: y * pose.scale, depth };
}

function skeletonOf(pose: CharacterPose, girth: number, fall: Fall): Skeleton {
  const { ankles, drop } = feetOf(pose, fall);
  const from = handPoses[pose.swing];
  const to = handPoses[pose.swingTo];
  const fraction = pose.swingBlend;
  const shoulderTurn = degreesToRadians(linearInterpolation(from.twist, to.twist, fraction));
  const hipTurn = shoulderTurn * hipTurnShare;
  // A falling body doesn't lean: it falls.
  const lean = fall.isFallen ? 0 : pose.lean * leanShift.shoulders;
  const placedLimb = (limb: Limb): Limb => ({
    root: fall.place(limb.root),
    joint: fall.place(limb.joint),
    end: fall.place(limb.end),
  });
  const lowered = (vector: Vector): Vector => point(vector.x, vector.y - drop, vector.z);

  const legs = sides.map((side, index) => {
    const hipsForward = stances[pose.stance].hipsForward;
    const hip = turned(
      point(side * body.hipHalfWidth, body.hipHeight - drop, hipsForward),
      hipTurn,
    );
    return placedLimb(bentLimb(hip, ankles[index], body.thigh, body.shin, sided(kneePole, side)));
  });

  const shoulderCenter = point(0, body.shoulderHeight - drop, lean);
  const shoulders = sides.map((side) =>
    add(shoulderCenter, turned(point(side * body.shoulderHalfWidth * girth, 0, 0), shoulderTurn)),
  );
  const racketHand = lowered(mix(from.hand, to.hand, fraction));
  const heldDirection = normalized(
    mix(normalized(from.heldDirection), normalized(to.heldDirection), fraction),
  );
  const resting = restingFreeHand(pose, shoulders[0], racketHand, heldDirection);
  let freeHand = resting;
  if (from.freeHand || to.freeHand) {
    freeHand = mix(
      from.freeHand ? lowered(from.freeHand) : resting,
      to.freeHand ? lowered(to.freeHand) : resting,
      fraction,
    );
  }
  if (fall.tumble.brace > 0) {
    // Down in the body's own frame, which the fall has turned.
    const floor = add(shoulders[0], scaled(fall.unrotate(point(0, -1, 0)), fallLook.braceReach));
    freeHand = mix(freeHand, floor, fall.tumble.brace);
  }
  const freeElbowPole = isPumping(pose) ? pumpingElbowPole : sided(elbowPole, -1);
  const armScale = pose.armScale ?? 1;
  // Longer arms put the hands as much farther from the shoulders.
  const arm = (shoulder: Vector, hand: Vector, pole: Vector): Limb =>
    bentLimb(
      shoulder,
      mix(shoulder, hand, armScale),
      body.upperArm * armScale,
      body.forearm * armScale,
      pole,
    );
  const arms = [
    arm(shoulders[0], freeHand, freeElbowPole),
    arm(shoulders[1], racketHand, sided(elbowPole, 1)),
  ].map(placedLimb);
  return {
    legs,
    arms,
    heldDirection: fall.rotate(heldDirection),
    racketFace: fall.rotate(normalized(mix(normalized(from.face), normalized(to.face), fraction))),
    hipTurn,
    shoulderTurn,
    drop,
    lean,
    fall,
  };
}

/** A direction given for the side 1, mirrored for the side −1. */
function sided(vector: Vector, side: number): Vector {
  return point(vector.x * side, vector.y, vector.z);
}

/**
 * Two bones, `upper` and `lower` long, from `root` reaching for `target`: the joint between them
 * bends toward `pole`. A target out of reach is reached for with the limb straight.
 */
function bentLimb(root: Vector, target: Vector, upper: number, lower: number, pole: Vector): Limb {
  const toTarget = subtract(target, root);
  const direction = normalized(toTarget);
  const length = Math.hypot(toTarget.x, toTarget.y, toTarget.z);
  const distance = clamp(length, Math.abs(upper - lower) + limbMinGap, upper + lower);
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const aside = Math.sqrt(Math.max(0, upper * upper - along * along));
  const bendWay = normalized(subtract(pole, scaled(direction, dot(pole, direction))));
  return {
    root,
    joint: add(root, add(scaled(direction, along), scaled(bendWay, aside))),
    end: add(root, scaled(direction, distance)),
  };
}

/** Where the ankles are, and how far the body drops: the stance, plus the stride's bob or hop. */
function feetOf(pose: CharacterPose, fall: Fall): { ankles: Vector[]; drop: number } {
  const stance = stances[pose.stance];
  const standing = sides.map((side) =>
    point(
      side * (body.hipHalfWidth + stance.spread),
      body.ankleHeight + (side > 0 ? (stance.raise ?? 0) : 0),
      (side < 0 ? stance.step : 0) + stance.reach,
    ),
  );
  if (fall.isFallen) {
    // The knees bend and the feet come up behind the falling body.
    const ankles = standing.map((ankle, index) =>
      add(ankle, scaled(fallLook.tuck[index], Math.sin((fall.tumble.share * Math.PI) / 2))),
    );
    return { ankles, drop: stance.drop * (1 - fall.tumble.share) };
  }
  if (pose.strideFrame === null) {
    return { ankles: standing, drop: stance.drop };
  }
  const phase = pose.strideFrame / strideCycle.frames;
  if (isShuffle(pose.stepHeading)) {
    const angle = phase * fullTurn;
    const open = (1 - Math.cos(angle)) / 2;
    const hop = Math.max(0, -Math.sin(angle)) * shuffle.hop;
    const ankles = standing.map((ankle, index) =>
      add(ankle, point(sides[index] * open * shuffle.spread, hop, 0)),
    );
    return { ankles, drop: stance.drop + shuffle.drop * open - hop };
  }
  const stride = strides[pose.stride];
  const angle = headingAngle(pose.stepHeading);
  const way = point(Math.sin(angle), 0, Math.cos(angle));
  const reach = isBackward(pose.stepHeading) ? stride.reach * backwardReach : stride.reach;
  let drop = stance.drop;
  const ankles = standing.map((ankle, index) => {
    const step = strideStepOf((phase + index / 2) % 1, pose.stride, reach);
    if (step.isMidStance) {
      drop = stance.drop + stride.bob;
    }
    return add(add(ankle, scaled(way, step.along)), point(0, step.lift, 0));
  });
  return { ankles, drop };
}

/**
 * A foot `phase` 0..1 into its stride: on the floor pushing back from `reach` in front to
 * `reach` behind, then swinging forward lifted.
 */
function strideStepOf(
  phase: number,
  stride: Stride,
  reach: number,
): { along: number; lift: number; isMidStance: boolean } {
  const { stance, lift } = strides[stride];
  if (phase < stance) {
    const progress = phase / stance;
    return {
      along: reach * (1 - 2 * progress),
      lift: 0,
      isMidStance: Math.abs(progress - midStance.center) < midStance.halfLength,
    };
  }
  const progress = (phase - stance) / (1 - stance);
  return {
    along: -reach * Math.cos(Math.PI * progress),
    lift: lift * Math.sin(Math.PI * progress),
    isMidStance: false,
  };
}

/** Straight or diagonally forward relative to the body; neither a shuffle nor a step back. */
export function isForwardStep(stepHeading: number): boolean {
  return stepHeading < quarterTurn || stepHeading > headingSteps - quarterTurn;
}

function isShuffle(stepHeading: number): boolean {
  return stepHeading === quarterTurn || stepHeading === headingSteps - quarterTurn;
}

function isBackward(stepHeading: number): boolean {
  return stepHeading > quarterTurn && stepHeading < headingSteps - quarterTurn;
}

/**
 * The free hand when the stroke doesn't move it: raised high in joy, pumping while running, on
 * the racket's throat in the ready position, otherwise hanging.
 */
function restingFreeHand(
  pose: CharacterPose,
  shoulder: Vector,
  racketHand: Vector,
  racketDirection: Vector,
): Vector {
  if (pose.freeArm === FreeArm.Up) {
    return add(shoulder, raisedFist.offset);
  }
  if (pose.strideFrame !== null && isPumping(pose)) {
    // The arm swings with the opposite leg: the right one, half a cycle behind the left.
    const phase = (pose.strideFrame / strideCycle.frames + 1 / 2) % 1;
    const swing = strideStepOf(phase, pose.stride, 1).along;
    return add(
      shoulder,
      point(
        runningArm.inward,
        -runningArm.drop + Math.max(0, swing) * runningArm.rise,
        swing * runningArm.swing,
      ),
    );
  }
  if (pose.stance === Stance.Crouch && pose.swing === SwingPose.Carry) {
    return add(racketHand, scaled(racketDirection, throatReach));
  }
  return add(shoulder, hangingHand);
}

/** Running, not shuffling, the free arm pumps with its elbow back. */
function isPumping(pose: CharacterPose): boolean {
  return pose.strideFrame !== null && !isShuffle(pose.stepHeading) && pose.freeArm === FreeArm.Hang;
}

type Part = { depth: number; draw: () => void };
/** The torso and the head stand just behind anything level with the body's middle. */
const torsoDepth = -1;
const headDepth = -0.9;

function drawCharacter(
  sprite: SpriteCanvas,
  palette: CharacterPalette,
  appearance: Appearance,
  pose: CharacterPose,
  skeleton: Skeleton,
  view: View,
): void {
  const legs = sides
    .map((side, index) => ({ side, leg: skeleton.legs[index] }))
    .sort(
      (first, second) => view.project(first.leg.root).depth - view.project(second.leg.root).depth,
    );
  const { isFallen } = skeleton.fall;
  const legParts: Part[] = [];
  for (const { side, leg } of legs) {
    const draw = (): void => {
      drawLeg(sprite, view, palette, appearance.hasTrousers, leg, side);
    };
    if (isFallen) {
      legParts.push({ depth: view.project(leg.joint).depth, draw });
    } else {
      // Upright, the legs are behind the shorts: the far one first.
      draw();
    }
  }
  const [freeArm, racketArm] = skeleton.arms;
  const headView = view.turnedBy(pose.headYaw ?? 0);
  const headLocal = headCenterOf(pose, skeleton);
  const headCenter = skeleton.fall.place(headLocal);
  const parts: Part[] = [
    ...legParts,
    {
      depth: isFallen ? view.project(fallenTorsoCenter(skeleton)).depth : torsoDepth,
      draw: () => {
        drawTorso(sprite, view, palette, skeleton);
      },
    },
    {
      depth: isFallen ? view.project(headCenter).depth : headDepth,
      draw: () => {
        drawHead(sprite, view, headView, palette, appearance, pose.mood, skeleton, headLocal);
      },
    },
    ...hairTailParts(sprite, headView, palette, appearance.hairStyle, headCenter),
    ...armParts(sprite, view, palette, freeArm, pose.freeArm === FreeArm.Up),
    ...armParts(sprite, view, palette, racketArm, false),
    ...heldParts(sprite, view, palette, appearance, racketArm.end, skeleton),
  ];
  parts.sort((first, second) => first.depth - second.depth);
  for (const part of parts) {
    part.draw();
  }
}

/**
 * The leg, then the sock and the shoe; in trousers, the trousers down to the shoe. A leg behind
 * the body is shaded; one in front shows a shaded edge.
 */
function drawLeg(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  hasTrousers: boolean,
  leg: Limb,
  side: number,
): void {
  const hip = view.project(leg.root);
  const knee = view.project(leg.joint);
  const ankle = view.project(leg.end);
  const isShaded = hip.depth < -1;
  const { isFallen } = view;
  const shade = hasTrousers ? palette.shortsShade : palette.skinShade;
  let color = hasTrousers ? palette.shorts : palette.skin;
  if (isShaded) {
    color = shade;
  }
  sprite.stroke(hip, knee, color, body.legThickness);
  sprite.stroke(knee, ankle, color, body.legThickness);
  if (!isShaded && !isFallen) {
    const edge = (spot: Spot): Spot => ({ x: spot.x + 1, y: spot.y });
    sprite.stroke(edge(hip), edge(knee), shade, 1);
    sprite.stroke(edge(knee), edge(ankle), shade, 1);
  }
  const sockTop = add(leg.end, scaled(normalized(subtract(leg.joint, leg.end)), sock.height));
  const sockColor = hasTrousers ? color : palette.socks;
  sprite.stroke(ankle, view.project(sockTop), sockColor, body.legThickness);
  drawShoe(sprite, view, palette, add(leg.end, view.rotate(point(side * shoe.outward, 0, 0))));
}

/** A box from the heel to the toe, filled point by point: the nearest one shows in each pixel. */
function drawShoe(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  ankle: Vector,
): void {
  const depths = new Map<number, number>();
  for (
    let across = -shoe.halfWidth + sampleStep / 2;
    across < shoe.halfWidth;
    across += sampleStep
  ) {
    for (let along = shoe.heel + sampleStep / 2; along < shoe.toe; along += sampleStep) {
      for (let height = sampleStep / 2; height < shoe.height; height += sampleStep) {
        const offset = view.rotate(point(across, height - body.ankleHeight, along));
        const color = height < shoe.soleHeight ? palette.shoesShade : palette.shoes;
        sprite.plotNearest(view.project(add(ankle, offset)), depths, color);
      }
    }
  }
}

/** The shape moved to sit around `spot`. */
function placed(shape: Shape, spot: Spot): Shape {
  return { ...shape, x: spot.x + shape.x, y: spot.y + shape.y };
}

function drawTorso(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  skeleton: Skeleton,
): void {
  if (skeleton.fall.isFallen) {
    drawFallenTorso(sprite, view, palette, skeleton);
    return;
  }
  const { drop, lean, hipTurn, shoulderTurn } = skeleton;
  const hips = (height: number): Section => view.section(point(0, height - drop, 0), hipTurn);
  const shorts = hips(body.shortsBottom);
  sprite.band(hips(body.shortsTop), shorts, (u) =>
    u > torsoShading.shortsShadeU ? palette.shortsShade : palette.shorts,
  );
  if (Math.abs(Math.sin(view.angle + hipTurn)) < detailFacing * 2) {
    sprite.box(
      { ...shortsSeam, x: shorts.x + shortsSeam.x, y: shorts.y + shortsSeam.y },
      palette.shortsShade,
    );
  }
  sprite.band(
    view.section(point(0, body.shirtTop - drop, lean), shoulderTurn),
    hips(body.shirtBottom),
    (u) => {
      if (u < torsoShading.shirtLightU) {
        return palette.shirtLight;
      }
      return u > torsoShading.shirtShadeU ? palette.shirtShade : palette.shirt;
    },
  );

  // A detail sits on the chest or the back: across it as the surface turns, level with the middle.
  const detailSpot = (height: number, across: number, forward: number): Spot => {
    const middle = point(0, height - drop, lean);
    const surface = add(middle, turned(point(across, 0, forward), shoulderTurn));
    return { x: view.project(surface).x, y: view.project(middle).y };
  };
  const chestFacing = -Math.cos(view.angle + shoulderTurn);
  if (chestFacing > detailFacing) {
    const neckline = detailSpot(body.shirtTop, 0, body.halfDepth);
    sprite.box(placed(frontNeckline, neckline), palette.skin);
    sprite.box(placed(frontNecklineTip, neckline), palette.skin);
    const logo = detailSpot(frontLogo.height, frontLogo.across, body.halfDepth);
    sprite.box(placed(frontLogo.shape, logo), palette.shirtLight);
  } else if (chestFacing < -detailFacing) {
    sprite.box(
      placed(backCollar, detailSpot(body.shirtTop, 0, -body.halfDepth)),
      palette.shirtShade,
    );
    const stripe = detailSpot(backStripe.height, 0, -body.halfDepth);
    sprite.box(placed(backStripe.shape, stripe), palette.shirtLight);
  }
}

/** The middle of the fallen torso, in body space. */
function fallenTorsoCenter(skeleton: Skeleton): Vector {
  const middle = (body.shortsBottom + body.shirtTop) / 2;
  return skeleton.fall.place(point(0, middle, 0));
}

/**
 * The torso lying or falling: a column of slices up the spine from the shorts to the collar, each
 * a flat oval across the spine, drawn from the far one to the near.
 */
function drawFallenTorso(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  skeleton: Skeleton,
): void {
  const { fall } = skeleton;
  const slices: { center: Projected; across: Spot; deep: Spot; color: string }[] = [];
  const offsetOf = (center: Vector, axis: Vector, centerSpot: Spot): Spot => {
    const end = view.project(add(center, fall.rotate(axis)));
    return { x: end.x - centerSpot.x, y: end.y - centerSpot.y };
  };
  for (let height = body.shortsBottom; height <= body.shirtTop; height += sampleStep) {
    const center = fall.place(point(0, height, 0));
    const centerSpot = view.project(center);
    slices.push({
      center: centerSpot,
      across: offsetOf(center, point(body.halfWidth * view.girth, 0, 0), centerSpot),
      deep: offsetOf(center, point(0, 0, body.halfDepth), centerSpot),
      color: height < body.shirtBottom ? palette.shorts : palette.shirt,
    });
  }
  slices.sort((first, second) => first.center.depth - second.center.depth);
  for (const { center, across, deep, color } of slices) {
    const isShorts = color === palette.shorts;
    const shade = isShorts ? palette.shortsShade : palette.shirtShade;
    const light = isShorts ? palette.shorts : palette.shirtLight;
    const halfWidth = Math.hypot(across.x, deep.x);
    // Edge-on the slice is only a line along both its axes: the oval covers them when it shows.
    for (const axis of [across, deep]) {
      sprite.stroke(
        { x: center.x - axis.x, y: center.y - axis.y },
        { x: center.x + axis.x, y: center.y + axis.y },
        color,
        1,
      );
    }
    sprite.disc(center, across, deep, (_radius, column) => {
      const u = ((column + 1 / 2) / sprite.scale - center.x) / halfWidth;
      if (u < torsoShading.shirtLightU) {
        return light;
      }
      return u > torsoShading.shirtShadeU ? shade : color;
    });
  }
}

/** The head's center in body space: it leans with the body and hangs in sorrow. */
function headCenterOf(pose: CharacterPose, skeleton: Skeleton): Vector {
  const hung = pose.mood === Mood.Sad ? hungHeadDrop : 0;
  const lean = skeleton.fall.isFallen ? 0 : pose.lean;
  return point(0, body.headHeight - skeleton.drop - hung, lean * leanShift.head);
}

/**
 * The head at `headLocal`, a spot of the upright body; the fall places it. The neck is seen by
 * the body's `view`, the head itself by `headView`, which may be turned.
 */
function drawHead(
  sprite: SpriteCanvas,
  view: View,
  headView: View,
  palette: CharacterPalette,
  appearance: Appearance,
  mood: Mood,
  skeleton: Skeleton,
  headLocal: Vector,
): void {
  const { fall } = skeleton;
  const headCenter = fall.place(headLocal);
  sprite.stroke(
    view.project(fall.place(point(0, body.neck.bottom - skeleton.drop, skeleton.lean))),
    view.project(fall.place(point(0, body.neck.top - skeleton.drop, headLocal.z))),
    palette.skinShade,
    body.neck.thickness,
  );
  const { hat } = appearance;
  if (hat) {
    drawBrim(sprite, headView, hat, headCenter, false);
  }
  const center = headView.project(headCenter);
  sprite.oval({ x: center.x, y: center.y, ...head }, (u, v) => {
    const surface = headView.headSurfaceAt(u, v);
    if (hat && surface.y > hats[hat.style].crownY) {
      return hat.color;
    }
    if (palette.headband && surface.y > headband.bottomY && surface.y < headband.topY) {
      return palette.headband;
    }
    if (isHairAt(surface, appearance.hairStyle)) {
      const isLit = u < headShading.hairLightU && v < headShading.hairLightV;
      return isLit ? palette.hairLight : palette.hair;
    }
    if (appearance.hasBeard && surface.y < beard.topY && surface.z > beard.frontZ) {
      return palette.hair;
    }
    if (u > headShading.cheekShadeU || surface.z < -hair.backZ) {
      return palette.skinShade;
    }
    return palette.skin;
  });
  drawFace(sprite, headView, palette, appearance, mood, center);
  if (hat) {
    drawBrim(sprite, headView, hat, headCenter, true);
  }
}

/** Whether the head's surface in this direction (body space) is under the hair. */
function isHairAt(surface: Vector, style: HairStyle): boolean {
  const isBack = surface.z < hair.backZ;
  const isSide = Math.abs(surface.x) > hair.sideX && surface.z < hair.sideZ;
  if (style === HairStyle.Bald) {
    return isBack && surface.y > hair.napeY && surface.y < baldTopY;
  }
  const isLong = style === HairStyle.Long;
  return (
    surface.y > hair.hairlineY ||
    (isBack && surface.y > (isLong ? longHair.napeY : hair.napeY)) ||
    (isSide && surface.y > (isLong ? longHair.sideY : hair.sideY))
  );
}

/**
 * The hat's brim, point by point: the half behind the head's center before the head is drawn,
 * the half in front of it after.
 */
function drawBrim(
  sprite: SpriteCanvas,
  view: View,
  hat: { style: HatStyle; color: string },
  headCenter: Vector,
  isFront: boolean,
): void {
  const { brimY, brimRadius, brimForward, brimFrom } = hats[hat.style];
  const center = add(headCenter, view.rotate(point(0, brimY * head.radiusY, brimForward)));
  const centerDepth = view.project(headCenter).depth;
  for (let across = -brimRadius; across <= brimRadius; across += sampleStep) {
    for (let along = -brimRadius; along <= brimRadius; along += sampleStep) {
      if (across * across + along * along > brimRadius * brimRadius) {
        continue;
      }
      if (brimForward + along < brimFrom) {
        continue;
      }
      const spot = view.project(add(center, view.rotate(point(across, 0, along))));
      if (spot.depth > centerDepth === isFront) {
        sprite.plot(spot, () => hat.color);
      }
    }
  }
}

/** Long hair or a ponytail hanging from the head, at its own depth. */
function hairTailParts(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  style: HairStyle,
  headCenter: Vector,
): Part[] {
  const tail = hairTails[style];
  if (!tail) {
    return [];
  }
  const from = view.project(add(headCenter, view.rotate(tail.from)));
  return [
    {
      depth: from.depth,
      draw: () => {
        const to = view.project(add(headCenter, view.rotate(tail.to)));
        sprite.stroke(from, to, palette.hair, tail.thickness);
      },
    },
  ];
}

/** What the racket hand holds, at its own depth. */
function heldParts(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  appearance: Appearance,
  hand: Vector,
  skeleton: Skeleton,
): Part[] {
  if (appearance.held === Held.Nothing) {
    return [];
  }
  if (appearance.held === Held.Racket) {
    const racketCenter = add(hand, scaled(skeleton.heldDirection, racket.grip + racket.headLength));
    return [
      {
        depth: view.project(racketCenter).depth,
        draw: () => {
          drawRacket(sprite, view, palette, hand, skeleton);
        },
      },
    ];
  }
  return [
    {
      depth: view.project(hand).depth,
      draw: () => {
        drawHeld(sprite, view, appearance, hand, skeleton.heldDirection);
      },
    },
  ];
}

/** A phone in the hand, or a flag on a pole pointing `direction` from it. */
function drawHeld(
  sprite: SpriteCanvas,
  view: View,
  appearance: Appearance,
  hand: Vector,
  direction: Vector,
): void {
  const spot = view.project(hand);
  if (appearance.held === Held.Phone) {
    sprite.box(placed(phone, spot), colors.phone);
    return;
  }
  const top = view.project(add(hand, scaled(direction, flag.above)));
  sprite.stroke(view.project(add(hand, scaled(direction, -flag.below))), top, colors.flagPole, 1);
  const isBackLeft = view.project(point(0, 0, -1)).x < 0;
  const stripeHeight = flag.height / appearance.flagStripes.length;
  appearance.flagStripes.forEach((color, index) => {
    sprite.box(
      {
        x: isBackLeft ? top.x - flag.length : top.x,
        y: top.y + index * stripeHeight,
        width: flag.length,
        height: stripeHeight,
      },
      color,
    );
  });
}

/** The ears, the eyes, the mouth and, side-on, the nose: wherever they face the camera. */
function drawFace(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  { hasGlasses }: Appearance,
  mood: Mood,
  center: Spot,
): void {
  const spotOf = (feature: Vector): { spot: Spot; u: number; facing: number } => {
    const { u, v, facing } = view.headSpotOf(feature);
    return { spot: { x: center.x + u * head.radiusX, y: center.y + v * head.radiusY }, u, facing };
  };
  const mirrored = (shape: Shape): Shape => ({ ...shape, x: -shape.x - shape.width });
  for (const feature of face.ears) {
    const { spot, u, facing } = spotOf(feature);
    if (facing > featureFacing.ear) {
      const color = u < -headShading.cheekShadeU ? palette.skin : palette.skinShade;
      sprite.box(placed(u < 0 ? ear : mirrored(ear), spot), color);
    }
  }
  for (const feature of face.eyes) {
    const { spot, facing } = spotOf(feature);
    if (facing > featureFacing.eye) {
      const isNarrow = mood === Mood.Happy || mood === Mood.Tired;
      const shape = isNarrow ? { ...eye, height: narrowEyeHeight } : eye;
      sprite.box(placed(shape, spot), colors.eyes);
    }
  }
  if (hasGlasses) {
    const seen = face.eyes.map(spotOf).filter(({ facing }) => facing > featureFacing.eye);
    drawGlasses(
      sprite,
      seen.map(({ spot }) => spot),
    );
  }
  const mouth = spotOf(face.mouth);
  if (mouth.facing > featureFacing.mouth) {
    const isSideOn = Math.abs(mouth.u) > profileMouthU;
    const color = mood === Mood.Neutral ? palette.skinShade : colors.eyes;
    for (const shape of isSideOn ? profileMouths[mood] : frontMouths[mood]) {
      const isMirrored = isSideOn && mouth.u < 0;
      sprite.box(placed(isMirrored ? mirrored(shape) : shape, mouth.spot), color);
    }
  }
  const noseSpot = spotOf(face.nose);
  if (noseSpot.facing > 0 && Math.abs(noseSpot.u) > featureFacing.noseSideU) {
    const direction = Math.sign(noseSpot.u);
    const edge = center.x + direction * (head.radiusX - nose.inset);
    sprite.box(
      {
        x: direction > 0 ? edge : edge - nose.width,
        y: noseSpot.spot.y - nose.height / 2,
        width: nose.width,
        height: nose.height,
      },
      palette.skin,
    );
  }
}

/** Sunglasses over the eyes seen, left to right. */
function drawGlasses(sprite: SpriteCanvas, eyes: readonly Spot[]): void {
  for (const spot of eyes) {
    sprite.box(placed(lens, spot), colors.glasses);
  }
  if (eyes.length === 2) {
    const [left, right] = [...eyes].sort((first, second) => first.x - second.x);
    const width = right.x - left.x;
    sprite.box({ x: left.x, y: left.y + lens.y, width, height: bridgeHeight }, colors.glasses);
  }
}

/** The upper arm with its sleeve, and the forearm: each drawn at its own depth. */
function armParts(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  arm: Limb,
  hasFist: boolean,
): Part[] {
  const shoulder = view.project(arm.root);
  const elbow = view.project(arm.joint);
  const hand = view.project(arm.end);
  // Lit from the left: the arm behind the body, or on the right of it, is shaded.
  const isShaded = shoulder.depth < -1 || (shoulder.depth <= 1 && shoulder.x > 0);
  const skin = isShaded ? palette.skinShade : palette.skin;
  const sleeveColor = isShaded ? palette.shirtShade : palette.shirtLight;
  return [
    {
      depth: (shoulder.depth + elbow.depth) / 2,
      draw: () => {
        sprite.stroke(shoulder, elbow, skin, body.armThickness);
        sprite.stroke(
          view.project(add(arm.root, view.rotate(point(0, sleeve.above, 0)))),
          view.project(mix(arm.root, arm.joint, sleeve.share)),
          sleeveColor,
          sleeve.thickness,
        );
      },
    },
    {
      depth: (elbow.depth + hand.depth) / 2,
      draw: () => {
        sprite.stroke(elbow, hand, skin, body.armThickness);
        if (hasFist) {
          const size = raisedFist.size;
          sprite.box(
            { x: hand.x - size / 2, y: hand.y - size / 2, width: size, height: size },
            skin,
          );
        }
      },
    },
  ];
}

/** The grip from the hand, then the head: the frame around checkered strings, as it faces the camera. */
function drawRacket(
  sprite: SpriteCanvas,
  view: View,
  palette: CharacterPalette,
  hand: Vector,
  skeleton: Skeleton,
): void {
  const direction = skeleton.heldDirection;
  const throat = add(hand, scaled(direction, racket.grip));
  sprite.stroke(view.project(hand), view.project(throat), colors.racketGrip, racket.gripThickness);
  const center = add(throat, scaled(direction, racket.headLength));
  // The strings turn partway to the camera, so that the racket never shows only its edge.
  const towardCamera = view.towardCamera();
  const facingSide = dot(skeleton.racketFace, towardCamera) < 0 ? -1 : 1;
  const drawnFace = add(skeleton.racketFace, scaled(towardCamera, facingSide * racket.faceTurn));
  const across = normalized(cross(drawnFace, direction));
  const centerSpot = view.project(center);
  const axisSpot = (axis: Vector, length: number): Spot => {
    const end = view.project(add(center, scaled(axis, length)));
    return { x: end.x - centerSpot.x, y: end.y - centerSpot.y };
  };
  const along = axisSpot(direction, racket.headLength);
  const side = axisSpot(across, racket.headWidth);
  // Edge-on the head is only its frame: a line along both axes, covered when the face shows.
  for (const axis of [along, side]) {
    sprite.stroke(
      { x: centerSpot.x - axis.x, y: centerSpot.y - axis.y },
      { x: centerSpot.x + axis.x, y: centerSpot.y + axis.y },
      colors.racketFrame,
      1,
    );
  }
  sprite.disc(centerSpot, along, side, (radius, column, row) => {
    if (radius > racketStringsRadius) {
      return colors.racketFrame;
    }
    return (column + row) % 2 ? palette.racketStrings : colors.racketStringsLight;
  });
}
