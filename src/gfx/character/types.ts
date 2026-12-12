import type { Vector } from './vector.js';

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
 * dive — both arms stretched up past the head (forward, as the body falls over), prone — the same
 * with the elbows bent, the body lying on the chest, sprawl — the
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
 * Duck — the hands over the head; track — the free hand pointing up at a lob, the racket ready
 * overhead; tweener… — the stroke between the legs; back sign… — the free hand signing to the server
 * behind the back; help down and helped up — the free hand given to one on the floor, and
 * taken; chest bump — the arms thrown back;
 * hug — the arms round the partner; argue… — the arms out at the umpire, and down at the line; cap
 * touch — the free hand at the visor; racket wipe… — the racket rubbed on the shirt.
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
  Prone: 'prone',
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
  Duck: 'duck',
  Track: 'track',
  TweenerBack: 'tweenerBack',
  TweenerHit: 'tweenerHit',
  TweenerFollow: 'tweenerFollow',
  BackSign: 'backSign',
  BackSignOpen: 'backSignOpen',
  HelpDown: 'helpDown',
  HelpedUp: 'helpedUp',
  ChestBump: 'chestBump',
  Hug: 'hug',
  ArgueOut: 'argueOut',
  ArgueLine: 'argueLine',
  CapTouch: 'capTouch',
  RacketWipe: 'racketWipe',
  RacketWipeUp: 'racketWipeUp',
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
  Straddle: 'straddle',
  LegsBack: 'legsBack',
  LegsAhead: 'legsAhead',
  Squat: 'squat',
} as const;
export type Stance = (typeof Stance)[keyof typeof Stance];

/** Walking with short steps, running with long ones, or skidding to a stop on a foot put out ahead. */
export const Stride = {
  Walk: 'walk',
  Run: 'run',
  Skid: 'skid',
} as const;
export type Stride = (typeof Stride)[keyof typeof Stride];

/**
 * The arm without the racket: free (hanging, swinging or helping the stroke), raised high, or
 * stretched out to its own side or across to the other.
 */
export const FreeArm = {
  Hang: 'hang',
  Up: 'up',
  Aside: 'aside',
  Across: 'across',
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

/** Short; long down to the shoulders; tied in a ponytail; or none on a bald head. */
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
 * The free hand is `brace` of the way down to the floor; the feet are thrown up behind by `kick`,
 * 0..1. `isGrounded` — the feet stay on the floor while the trunk goes over, else the legs go with it.
 */
export type Tumble = {
  share: number;
  way: number;
  brace: number;
  kick: number;
  isGrounded: boolean;
};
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

/** The stride cycle; the legs are half a cycle apart. */
export const strideCycle = { frames: 8 };
/** Frames of the stride cycle where a foot lands. */
export const footDownFrames = [0, strideCycle.frames / 2];

/**
 * A stroke's moment for a right-handed player, in body space with the knees straight: the
 * racket hand, which way what it holds points from it, which way the strings face, the turn of the
 * shoulders (degrees clockwise seen from above: a forehand coils with a positive turn), and the
 * free hand if the stroke moves it.
 */
export type HandPose = {
  hand: Vector;
  heldDirection: Vector;
  face: Vector;
  twist: number;
  freeHand?: Vector;
};

/**
 * Knees bent: the hips drop by `drop` and move `hipsForward`, the feet spread apart by `spread`
 * and both move `reach` forward; in a lunge the foot opposite the racket steps forward by `step`.
 * The foot on the racket's side is off the floor by `raise`.
 */
export type StanceShape = {
  drop: number;
  hipsForward: number;
  spread: number;
  reach: number;
  step: number;
  raise?: number;
};

export type SteppingStride = Exclude<Stride, typeof Stride.Skid>;

/**
 * The body. Legs: hips `hipHalfWidth` from the middle, thigh and shin bones, the ankle above the
 * floor. The torso is an oval `halfWidth` across the chest, `waistHalfWidth` at the waist and the
 * shorts, and `halfDepth` deep; the shorts and the shirt
 * between the given heights. Arms: shoulders `shoulderHalfWidth` from the middle.
 */
export type BodyProportions = {
  hipHeight: number;
  hipHalfWidth: number;
  thigh: number;
  shin: number;
  ankleHeight: number;
  legThickness: number;
  halfWidth: number;
  waistHalfWidth: number;
  halfDepth: number;
  shortsBottom: number;
  shortsTop: number;
  shirtBottom: number;
  shirtTop: number;
  shoulderHeight: number;
  shoulderHalfWidth: number;
  upperArm: number;
  forearm: number;
  armThickness: number;
  neck: { bottom: number; top: number; thickness: number };
  headHeight: number;
};

/** How the body moves, sprite units. */
export type MotionLook = {
  /** The hips turn this share of the shoulders' turn in a stroke. */
  hipTurnShare: number;
  /** How far the shoulders and the head lean. */
  leanShift: { shoulders: number; head: number };
  /** Which way the knees and the elbows bend, for the side 1; the free elbow's way pumping. */
  kneePole: Vector;
  elbowPole: Vector;
  pumpingElbowPole: Vector;
  /** Sitting, the hips move forward so that the thighs stick out from under the belly; the feet spread. */
  sitting: { hipsForward: number; spread: number };
  /**
   * Each foot is on the floor for `stance` of the cycle, pushing back from `reach` in front of the
   * hip to `reach` behind it, then swings forward lifted up to `lift`; the body drops by `bob`
   * over the bent leg.
   */
  strides: Record<SteppingStride, { stance: number; reach: number; lift: number; bob: number }>;
  /** Stepping backward the steps are this share as long. */
  backwardReach: number;
  /** Skidding, one foot is `lead` out the way the body goes, the other `trail` behind, the body `drop` lower. */
  skid: { lead: number; trail: number; drop: number; sideways: number };
  /** The middle of a foot's time on the floor, as shares of it: the body is low over the bent leg. */
  midStance: { center: number; halfLength: number };
  /** A shuffle opens the feet `spread` each way, the body dropping by `drop`, and closes them with a hop of `hop`. */
  shuffle: { spread: number; drop: number; hop: number };
  /**
   * The free arm running: the hand `drop` below the shoulder and `inward` of it, swinging `swing`
   * forward and back, rising by `rise` as it comes forward.
   */
  runningArm: { drop: number; inward: number; swing: number; rise: number };
  /**
   * The free hand's offset from the shoulder, for the side −1: hanging, stretched out to its side,
   * across the body, and out for balance in a skid.
   */
  freeHands: { hang: Vector; aside: Vector; across: Vector; skid: Vector };
  raisedFist: { offset: Vector; size: number };
  /** In the ready position the free hand holds the racket's throat, this far up from the hand. */
  throatReach: number;
};

/**
 * A body falling over turns about the hips, and sinks by `sink` as it comes to lie; the feet are
 * drawn up toward `tuck` (relative to standing) behind it as they kick up. A hand bracing on the
 * floor is up to `braceReach` from the shoulder, `palmHeight` above the floor.
 */
export type FallLook = { sink: number; braceReach: number; palmHeight: number; tuck: Vector[] };

/**
 * How the bodies are built and move, written by the pose editor (support/poseEditor.html). The
 * sitting stance is worked out from the legs.
 */
export type Poses = {
  body: BodyProportions;
  hands: Record<SwingPose, HandPose>;
  stances: Record<Exclude<Stance, typeof Stance.Sit>, StanceShape>;
  motion: MotionLook;
  fall: FallLook;
};
