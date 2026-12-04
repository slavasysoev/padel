// Player sprites drawn from simple shapes, then outlined, and cached per pose.
// Shape coordinates are in sprite units: x from the body's center, y up from the feet (negative);
// a sprite of scale 1 has 1 pixel per unit.
import type { PlayerPalette } from '../config/palettes.js';
import { colors } from '../config/render.js';
import { contextOf, createCanvas } from './canvas.js';

/** Sprite canvas size; the feet are at (originX, originY). */
export const spriteGrid = { width: 50, height: 56, originX: 25, originY: 52 };
/** Top of the head (headband included) at scale 1, sprite units above the feet. */
export const characterHeight = 38;

/**
 * Low… — the underhand serve swing, over… — the overhead bandeja and smash, volley… — the short
 * punch before the bounce, backhand… — the strokes across the body. Carry — the racket held up
 * while running or ready, raise — held high in joy or to tap rackets, droop — hanging in sorrow.
 */
export const SwingPose = {
  Rest: 'rest',
  Carry: 'carry',
  Raise: 'raise',
  Droop: 'droop',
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
} as const;
export type SwingPose = (typeof SwingPose)[keyof typeof SwingPose];

export const Stance = {
  Stand: 'stand',
  Crouch: 'crouch',
  Lunge: 'lunge',
} as const;
export type Stance = (typeof Stance)[keyof typeof Stance];

/** Running along the court with long strides, or across it with shuffle steps. */
export const Stride = {
  Run: 'run',
  Shuffle: 'shuffle',
} as const;
export type Stride = (typeof Stride)[keyof typeof Stride];

/** The arm without the racket: hanging (swinging while running) or raised high. */
export const FreeArm = {
  Hang: 'hang',
  Up: 'up',
} as const;
export type FreeArm = (typeof FreeArm)[keyof typeof FreeArm];

/** The face: a smile, a frown with the head hung, or the mouth open in a shout. */
export const Mood = {
  Neutral: 'neutral',
  Happy: 'happy',
  Sad: 'sad',
  Shout: 'shout',
} as const;
export type Mood = (typeof Mood)[keyof typeof Mood];

/**
 * Which way the player looks on screen: away from the camera (seen from the back), toward it, or
 * side-on to the left or the right.
 */
export const Facing = {
  Back: 'back',
  Front: 'front',
  Left: 'left',
  Right: 'right',
} as const;
export type Facing = (typeof Facing)[keyof typeof Facing];

export type CharacterPose = {
  /** Depth scale: 1 near the camera, smaller farther away. */
  scale: number;
  /** Frame of the walk cycle, 0 to `walkCycle.frames` − 1; null — standing. */
  walkFrame: number | null;
  /** Seen side-on the player always runs. */
  stride: Stride;
  swing: SwingPose;
  stance: Stance;
  freeArm: FreeArm;
  mood: Mood;
  facing: Facing;
  /** Screen side of the racket arm, seen from the back or the front: 1 right, -1 left. */
  hand: number;
};

type Shape = { x: number; y: number; width: number; height: number };
type Spot = { x: number; y: number };
type Oval = { x: number; y: number; radiusX: number; radiusY: number };

/**
 * The walk cycle. A stride swings each foot `reach` forward and back and lifts it up to `lift`
 * as it comes forward; the legs are half a cycle apart. A shuffle step spreads the feet by up to
 * `spread` each and closes them with a hop of `hop`. The body drops by `bob` as a foot lands.
 */
export const walkCycle = { frames: 6, reach: 1.5, lift: 3, spread: 1.5, hop: 1, bob: 1 };
/** Frames of the walk cycle where a foot lands: the legs are half a cycle apart. */
export const footDownFrames = [0, walkCycle.frames / 2];
/** A foot lifted this high, seen from the back, shows its sole. */
const soleShowLift = 2;

const legs = [
  { x: -4.5, shoeShift: -1 },
  { x: 1.5, shoeShift: 0 },
];
const leg = { top: -11, width: 3, shadeX: 2, shadeWidth: 1 };
/**
 * Knees bent: everything above the legs drops by `drop` and the feet spread apart by `spread`;
 * in a lunge the foot opposite the racket steps forward by `step`.
 */
const stances: Record<Stance, { drop: number; spread: number; step: number }> = {
  stand: { drop: 0, spread: 0, step: 0 },
  crouch: { drop: 2, spread: 1, step: 0 },
  lunge: { drop: 1.5, spread: 1, step: 3 },
};
const sock = { top: -4, height: 2 };
const shoe = { top: -2, width: 4, height: 2, soleTop: -1, soleHeight: 1 };

const shorts = { x: -6, y: -16, width: 12, height: 6 };
const shortsShade = { x: 2.5, y: -16, width: 3.5, height: 6 };
const shortsSeam = { x: -0.5, y: -11.5, width: 1, height: 1.5 };
const shirt = { x: -6, y: -26, width: 12, height: 11 };
const shirtLight = { x: -6, y: -26, width: 2, height: 11 };
const shirtShade = { x: 3.5, y: -26, width: 2.5, height: 11 };
const frontNeckline = { x: -1.5, y: -26, width: 3, height: 1.2 };
const frontNecklineTip = { x: -0.5, y: -25, width: 1, height: 1 };
const frontLogo = { x: -4, y: -23, width: 2, height: 1 };
const backCollar = { x: -2, y: -26, width: 4, height: 1 };
const backStripe = { x: -1, y: -23, width: 2, height: 4 };

const arm = { leftX: -8, rightX: 6, width: 2, sleeveTop: -26, sleeveHeight: 4 };
const forearm = { top: -22, height: 8 };
/**
 * The free arm while running, for the side 1: bent at the elbow, the hand rises and comes inward
 * as the arm swings forward (`forward` 1) and drops a little as it swings back (−1).
 */
const runningArm = {
  elbow: { x: 7.5, y: -19.5 },
  hand: { x: 7.5, y: -16 },
  forwardRise: 5,
  forwardInward: 2.5,
  backDrop: 1,
  /** The arms are held half forward while shuffling. */
  shuffleForward: 0.5,
};
/** The free arm raised, for the side 1: from the shoulder up to the fist. */
const raisedArm = { shoulder: { x: 7, y: -24 }, fist: { x: 9, y: -35 }, fistSize: 2.5 };

const neck = { x: -1.5, y: -28, width: 3, height: 2 };
const head = { x: 0, y: -33.5, radiusX: 5, radiusY: 5.5 };
/** Head shading thresholds in the head's unit circle (u right, v down). */
const headShading = {
  hairLightU: -0.2,
  hairLightV: -0.62,
  hairlineV: -0.28,
  sideHairU: 0.78,
  sideHairV: 0.35,
  cheekShadeU: 0.55,
  backHairLightV: -0.6,
  napeV: 0.6,
};
const eyes = [
  { x: -2.5, y: -33.3, width: 1, height: 2 },
  { x: 1.5, y: -33.3, width: 1, height: 2 },
];
/** Eyes narrowed in a smile: their top part. */
const narrowEyeHeight = 1;
const frontMouths: Record<Mood, readonly Shape[]> = {
  neutral: [{ x: -0.5, y: -30.5, width: 1, height: 0.6 }],
  happy: [
    { x: -1, y: -30.4, width: 2, height: 1 },
    { x: -2, y: -31.4, width: 1, height: 1 },
    { x: 1, y: -31.4, width: 1, height: 1 },
  ],
  sad: [
    { x: -1, y: -31.4, width: 2, height: 1 },
    { x: -2, y: -30.4, width: 1, height: 1 },
    { x: 1, y: -30.4, width: 1, height: 1 },
  ],
  shout: [{ x: -1, y: -31.4, width: 2, height: 2 }],
};
const leftEar = { x: -5.6, y: -34, width: 1, height: 2 };
const rightEar = { x: 4.6, y: -34, width: 1, height: 2 };
const headband = { x: -5, y: -36.5, width: 10, height: 1.3 };
/** The head hung in sorrow, seen from the back, sprite units lower; from the front the face shows it. */
const hungHeadDrop = 1;

const shoulder = { x: 7, y: -24.5 };
const gripThickness = 1.2;
/** Inside this squared radius of the racket head are the strings, outside — the frame. */
const racketStringsRadius = 0.5;

/**
 * Racket positions for the hand side 1; x is mirrored for the other hand. The shoulder moves
 * toward the middle when the body turns for a backhand.
 */
type RacketPose = { handPoint: Spot; gripEnd: Spot; racketHead: Oval; shoulder?: Spot };
const racketPoses: Record<SwingPose, RacketPose> = {
  rest: {
    handPoint: { x: 7, y: -15.5 },
    gripEnd: { x: 8, y: -20 },
    racketHead: { x: 8.5, y: -23.5, radiusX: 2.8, radiusY: 3.6 },
  },
  carry: {
    handPoint: { x: 7.5, y: -18 },
    gripEnd: { x: 8.5, y: -21.5 },
    racketHead: { x: 9.5, y: -25, radiusX: 2.8, radiusY: 3.6 },
  },
  raise: {
    handPoint: { x: 9, y: -34 },
    gripEnd: { x: 9.5, y: -37 },
    racketHead: { x: 10, y: -40.5, radiusX: 2.8, radiusY: 3.6 },
  },
  droop: {
    handPoint: { x: 7, y: -15 },
    gripEnd: { x: 7.5, y: -11.5 },
    racketHead: { x: 8, y: -7.5, radiusX: 2.8, radiusY: 3.6 },
  },
  back: {
    handPoint: { x: 11, y: -26 },
    gripEnd: { x: 11.5, y: -29 },
    racketHead: { x: 12, y: -32, radiusX: 2.8, radiusY: 3.6 },
  },
  hit: {
    handPoint: { x: 11, y: -21 },
    gripEnd: { x: 12.5, y: -21 },
    racketHead: { x: 16, y: -21, radiusX: 3.8, radiusY: 2.6 },
  },
  follow: {
    handPoint: { x: -2, y: -25 },
    gripEnd: { x: -4.5, y: -28 },
    racketHead: { x: -6, y: -31, radiusX: 2.8, radiusY: 3.6 },
  },
  backhandBack: {
    shoulder: { x: 5, y: -24.5 },
    handPoint: { x: -6, y: -25 },
    gripEnd: { x: -8, y: -28 },
    racketHead: { x: -10, y: -31.5, radiusX: 2.8, radiusY: 3.6 },
  },
  backhandHit: {
    shoulder: { x: 2, y: -24 },
    handPoint: { x: -9, y: -20 },
    gripEnd: { x: -11, y: -20 },
    racketHead: { x: -14.5, y: -20, radiusX: 3.8, radiusY: 2.6 },
  },
  backhandFollow: {
    handPoint: { x: 9, y: -28 },
    gripEnd: { x: 11, y: -31 },
    racketHead: { x: 12.5, y: -34.5, radiusX: 2.8, radiusY: 3.6 },
  },
  volleyBack: {
    handPoint: { x: 9, y: -25 },
    gripEnd: { x: 10, y: -28 },
    racketHead: { x: 11, y: -31.5, radiusX: 2.8, radiusY: 3.6 },
  },
  volleyHit: {
    handPoint: { x: 10, y: -23 },
    gripEnd: { x: 12, y: -23.5 },
    racketHead: { x: 15.5, y: -24.5, radiusX: 3.8, radiusY: 2.6 },
  },
  backhandVolleyBack: {
    shoulder: { x: 4, y: -24.5 },
    handPoint: { x: -5, y: -25 },
    gripEnd: { x: -7, y: -28 },
    racketHead: { x: -8.5, y: -31.5, radiusX: 2.8, radiusY: 3.6 },
  },
  backhandVolleyHit: {
    shoulder: { x: 2, y: -24.5 },
    handPoint: { x: -8, y: -23 },
    gripEnd: { x: -10, y: -23.5 },
    racketHead: { x: -13.5, y: -24.5, radiusX: 3.8, radiusY: 2.6 },
  },
  lowBack: {
    handPoint: { x: 10, y: -15 },
    gripEnd: { x: 11.5, y: -11 },
    racketHead: { x: 13, y: -7.5, radiusX: 2.8, radiusY: 3.6 },
  },
  lowHit: {
    handPoint: { x: 10, y: -16 },
    gripEnd: { x: 11.5, y: -15.5 },
    racketHead: { x: 15, y: -15, radiusX: 3.8, radiusY: 2.6 },
  },
  overBack: {
    handPoint: { x: 10, y: -31 },
    gripEnd: { x: 11, y: -34 },
    racketHead: { x: 12, y: -37.5, radiusX: 2.8, radiusY: 3.6 },
  },
  overHit: {
    handPoint: { x: 8, y: -34 },
    gripEnd: { x: 8.5, y: -37 },
    racketHead: { x: 9, y: -41, radiusX: 2.8, radiusY: 3.6 },
  },
};

const cache = new WeakMap<PlayerPalette, Map<string, HTMLCanvasElement>>();

export function characterSprite(palette: PlayerPalette, pose: CharacterPose): HTMLCanvasElement {
  let sprites = cache.get(palette);
  if (!sprites) {
    sprites = new Map();
    cache.set(palette, sprites);
  }
  const key = [
    pose.scale,
    pose.walkFrame,
    pose.stride,
    pose.swing,
    pose.stance,
    pose.freeArm,
    pose.mood,
    pose.facing,
    pose.hand,
  ].join('|');
  let sprite = sprites.get(key);
  if (!sprite) {
    sprite = buildCharacter(palette, pose);
    sprites.set(key, sprite);
  }
  return sprite;
}

/** Pixel grid of colors (null — transparent) with shape helpers in sprite units. */
class SpriteCanvas {
  readonly pixels: (string | null)[] = new Array<string | null>(
    spriteGrid.width * spriteGrid.height,
  ).fill(null);
  /** Added to the y of every shape drawn from now on, sprite units. */
  shiftY = 0;

  constructor(private readonly scale: number) {}

  box(shape: Shape, color: string): void {
    const left = Math.round(shape.x * this.scale);
    const right = Math.max(Math.round((shape.x + shape.width) * this.scale), left + 1);
    const top = Math.round((shape.y + this.shiftY) * this.scale);
    const bottom = Math.max(
      Math.round((shape.y + this.shiftY + shape.height) * this.scale),
      top + 1,
    );
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        this.set(spriteGrid.originX + x, spriteGrid.originY + y, color);
      }
    }
  }

  /** Filled oval; colorAt picks the color by the position inside it (u, v in -1..1). */
  oval(oval: Oval, colorAt: (u: number, v: number) => string): void {
    const centerX = oval.x * this.scale;
    const centerY = (oval.y + this.shiftY) * this.scale;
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

  toCanvas(): HTMLCanvasElement {
    const canvas = createCanvas(spriteGrid.width, spriteGrid.height);
    const context = contextOf(canvas);
    this.pixels.forEach((color, index) => {
      if (color) {
        context.fillStyle = color;
        context.fillRect(index % spriteGrid.width, Math.floor(index / spriteGrid.width), 1, 1);
      }
    });
    return canvas;
  }

  private set(x: number, y: number, color: string): void {
    if (x >= 0 && y >= 0 && x < spriteGrid.width && y < spriteGrid.height) {
      this.pixels[y * spriteGrid.width + x] = color;
    }
  }
}

/**
 * Where a foot is in the walk cycle: `forward` −1..1 along the stride, `lift` off the floor
 * and `spread` outward, sprite units. The leg with `legIndex` 1 is half a cycle behind.
 */
function footOf(
  pose: CharacterPose,
  legIndex: number,
): { forward: number; lift: number; spread: number } {
  if (pose.walkFrame === null) {
    return { forward: 0, lift: 0, spread: 0 };
  }
  const angle = (2 * Math.PI * pose.walkFrame) / walkCycle.frames;
  if (pose.stride === Stride.Shuffle) {
    return {
      forward: 0,
      lift: Math.sin(angle) > 0 ? walkCycle.hop : 0,
      spread: Math.cos(angle) * walkCycle.spread,
    };
  }
  const legAngle = angle + legIndex * Math.PI;
  return {
    forward: Math.cos(legAngle),
    lift: Math.max(0, Math.sin(legAngle)) * walkCycle.lift,
    spread: 0,
  };
}

function buildCharacter(palette: PlayerPalette, pose: CharacterPose): HTMLCanvasElement {
  const sprite = new SpriteCanvas(pose.scale);
  if (isSideOn(pose.facing)) {
    drawProfile(sprite, palette, pose);
  } else {
    drawFrontOrBack(sprite, palette, pose);
  }
  sprite.outline(colors.outline);
  return sprite.toCanvas();
}

export function isSideOn(facing: Facing): boolean {
  return facing === Facing.Left || facing === Facing.Right;
}

/** How far the body drops: the knees bent in the stance, and a foot landing in the run. */
function dropOf(pose: CharacterPose): number {
  const isFootDown = pose.walkFrame !== null && footDownFrames.includes(pose.walkFrame);
  return stances[pose.stance].drop + (isFootDown ? walkCycle.bob : 0);
}

function drawFrontOrBack(sprite: SpriteCanvas, palette: PlayerPalette, pose: CharacterPose): void {
  const stance = stances[pose.stance];
  const drop = dropOf(pose);
  const facesCamera = pose.facing === Facing.Front;
  // Forward goes up the screen when seen from the back, down when facing the camera.
  const forwardY = facesCamera ? 1 : -1;

  legs.forEach(({ x: legX, shoeShift }, legIndex) => {
    const isLeftLeg = legX < 0;
    const foot = footOf(pose, legIndex);
    const outward = isLeftLeg ? -1 : 1;
    const x = legX + outward * (stance.spread + foot.spread);
    const isFrontLeg = isLeftLeg === pose.hand > 0;
    const footY =
      -foot.lift + forwardY * (foot.forward * walkCycle.reach + (isFrontLeg ? stance.step : 0));
    const top = leg.top + drop;
    const length = footY + sock.top - top;
    sprite.box({ x, y: top, width: leg.width, height: length }, palette.skin);
    sprite.box(
      { x: x + leg.shadeX, y: top, width: leg.shadeWidth, height: length },
      palette.skinShade,
    );
    sprite.box({ x, y: footY + sock.top, width: leg.width, height: sock.height }, palette.socks);
    const shoeX = x + shoeShift;
    const showsSole = !facesCamera && foot.lift >= soleShowLift;
    sprite.box(
      { x: shoeX, y: footY + shoe.top, width: shoe.width, height: shoe.height },
      showsSole ? palette.shoesShade : palette.shoes,
    );
    sprite.box(
      { x: shoeX, y: footY + shoe.soleTop, width: shoe.width, height: shoe.soleHeight },
      palette.shoesShade,
    );
  });

  sprite.shiftY = drop;
  sprite.box(shorts, palette.shorts);
  sprite.box(shortsShade, palette.shortsShade);
  sprite.box(shortsSeam, palette.shortsShade);
  sprite.box(shirt, palette.shirt);
  sprite.box(shirtLight, palette.shirtLight);
  sprite.box(shirtShade, palette.shirtShade);
  if (facesCamera) {
    sprite.box(frontNeckline, palette.skin);
    sprite.box(frontNecklineTip, palette.skin);
    sprite.box(frontLogo, palette.shirtLight);
  } else {
    sprite.box(backCollar, palette.shirtShade);
    sprite.box(backStripe, palette.shirtLight);
  }

  // Arms: the racket arm hangs only at rest; otherwise it is drawn with the racket.
  for (const side of [-1, 1]) {
    const x = side < 0 ? arm.leftX : arm.rightX;
    const sleeveColor = side < 0 ? palette.shirtLight : palette.shirtShade;
    const skinColor = side < 0 ? palette.skin : palette.skinShade;
    sprite.box({ x, y: arm.sleeveTop, width: arm.width, height: arm.sleeveHeight }, sleeveColor);
    if (side === pose.hand && pose.swing !== SwingPose.Rest) {
      continue;
    }
    if (side !== pose.hand && pose.freeArm === FreeArm.Up) {
      drawRaisedArm(sprite, side, skinColor);
    } else if (pose.walkFrame !== null) {
      drawRunningArm(sprite, pose, side, skinColor);
    } else {
      sprite.box({ x, y: forearm.top, width: arm.width, height: forearm.height }, skinColor);
    }
  }

  if (pose.mood === Mood.Sad && !facesCamera) {
    sprite.shiftY += hungHeadDrop;
  }
  sprite.box(neck, palette.skinShade);
  drawHead(sprite, palette, pose);
  sprite.shiftY = drop;
  drawRacket(sprite, palette, pose);
}

/** The free arm while running: it swings opposite to the leg on its side. */
function drawRunningArm(
  sprite: SpriteCanvas,
  pose: CharacterPose,
  side: number,
  color: string,
): void {
  const oppositeLegIndex = side < 0 ? 1 : 0;
  const forward =
    pose.stride === Stride.Shuffle
      ? runningArm.shuffleForward
      : footOf(pose, oppositeLegIndex).forward;
  const forwardPart = Math.max(0, forward);
  const backPart = Math.max(0, -forward);
  const elbow = { x: side * runningArm.elbow.x, y: runningArm.elbow.y };
  const hand = {
    x: side * (runningArm.hand.x - forwardPart * runningArm.forwardInward),
    y: runningArm.hand.y - forwardPart * runningArm.forwardRise + backPart * runningArm.backDrop,
  };
  sprite.stroke({ x: side * shoulder.x, y: forearm.top }, elbow, color);
  sprite.stroke(elbow, hand, color);
}

function drawRaisedArm(sprite: SpriteCanvas, side: number, color: string): void {
  const fist = { x: side * raisedArm.fist.x, y: raisedArm.fist.y };
  sprite.stroke({ x: side * raisedArm.shoulder.x, y: raisedArm.shoulder.y }, fist, color);
  const size = raisedArm.fistSize;
  sprite.box({ x: fist.x - size / 2, y: fist.y - size / 2, width: size, height: size }, color);
}

function drawHead(sprite: SpriteCanvas, palette: PlayerPalette, pose: CharacterPose): void {
  const shading = headShading;
  if (pose.facing === Facing.Front) {
    sprite.oval(head, (u, v) => {
      if (u < shading.hairLightU && v < shading.hairLightV) {
        return palette.hairLight;
      }
      if (v < shading.hairlineV || (Math.abs(u) > shading.sideHairU && v < shading.sideHairV)) {
        return palette.hair;
      }
      return u > shading.cheekShadeU ? palette.skinShade : palette.skin;
    });
    drawFace(sprite, palette, pose.mood);
  } else {
    sprite.oval(head, (u, v) => {
      if (u < shading.hairLightU && v < shading.backHairLightV) {
        return palette.hairLight;
      }
      return v < shading.napeV ? palette.hair : palette.skinShade;
    });
    sprite.box(leftEar, palette.skin);
    sprite.box(rightEar, palette.skinShade);
  }
  if (palette.headband) {
    sprite.box(headband, palette.headband);
  }
}

function drawFace(sprite: SpriteCanvas, palette: PlayerPalette, mood: Mood): void {
  for (const eye of eyes) {
    sprite.box(eyeOf(eye, mood), colors.eyes);
  }
  drawShapes(sprite, frontMouths[mood], mouthColorOf(palette, mood));
}

/** Eyes narrow in a smile. */
function eyeOf(eye: Shape, mood: Mood): Shape {
  return mood === Mood.Happy ? { ...eye, height: narrowEyeHeight } : eye;
}

/** A calm mouth is a shade of the skin; a smile, a frown or a shout is drawn dark. */
function mouthColorOf(palette: PlayerPalette, mood: Mood): string {
  return mood === Mood.Neutral ? palette.skinShade : colors.eyes;
}

function drawShapes(sprite: SpriteCanvas, shapes: readonly Shape[], color: string): void {
  for (const shape of shapes) {
    sprite.box(shape, color);
  }
}

function drawRacket(sprite: SpriteCanvas, palette: PlayerPalette, pose: CharacterPose): void {
  const hand = pose.hand;
  const racket = racketPoses[pose.swing];
  const mirror = (spot: Spot): Spot => ({ x: spot.x * hand, y: spot.y });
  const handPoint = mirror(racket.handPoint);
  const racketHead: Oval = { ...racket.racketHead, x: racket.racketHead.x * hand };
  const armColor = hand > 0 ? palette.skinShade : palette.skin;
  const drawArm = (): void => {
    if (pose.swing !== SwingPose.Rest) {
      sprite.stroke(mirror(racket.shoulder ?? shoulder), handPoint, armColor);
    }
  };
  const drawRacketItself = (): void => {
    drawRacketShape(sprite, palette, pose.scale, handPoint, mirror(racket.gripEnd), racketHead);
  };
  // On the follow-through the racket is behind the arm that crosses the body.
  if (pose.swing === SwingPose.Follow) {
    drawRacketItself();
    drawArm();
  } else {
    drawArm();
    drawRacketItself();
  }
}

/** The grip from the hand to its end, and the head: the frame around checkered strings. */
function drawRacketShape(
  sprite: SpriteCanvas,
  palette: PlayerPalette,
  scale: number,
  handPoint: Spot,
  gripEnd: Spot,
  racketHead: Oval,
): void {
  sprite.stroke(handPoint, gripEnd, colors.racketGrip, gripThickness);
  sprite.oval(racketHead, (u, v) => {
    if (u * u + v * v > racketStringsRadius) {
      return colors.racketFrame;
    }
    const column = Math.round((u + 1) * racketHead.radiusX * scale);
    const row = Math.round((v + 1) * racketHead.radiusY * scale);
    return (column + row) % 2 ? palette.racketStrings : colors.racketStringsLight;
  });
}

/**
 * Seen side-on: drawn facing right and mirrored for the left. Right-handed, the player holds
 * the racket in the near arm when facing right and in the far one when facing left; the far
 * arm and leg are shaded.
 */
const profile = {
  shorts: { x: -3.5, y: -16, width: 7, height: 6 },
  shortsShade: { x: -3.5, y: -16, width: 2, height: 6 },
  shirt: { x: -3.5, y: -26, width: 7, height: 11 },
  shirtShade: { x: -3.5, y: -26, width: 1.5, height: 11 },
  shirtLight: { x: 2, y: -26, width: 1.5, height: 11 },
  sleeve: { x: -1, y: -26, width: 2.5, height: 4 },
  neck: { x: -1, y: -28, width: 2.5, height: 2 },
  head: { x: 0.5, y: -33.5, radiusX: 4.5, radiusY: 5.5 },
  /** The hair covers the head behind this u of its unit circle, down to the nape. */
  hairBackU: -0.1,
  eye: { x: 2.5, y: -33.3, width: 1, height: 2 },
  nose: { x: 4.8, y: -33, width: 1, height: 1.5 },
  ear: { x: -0.5, y: -34, width: 1, height: 2 },
  headband: { x: -4, y: -36.5, width: 9, height: 1.3 },
  hip: { x: 0, y: -11 },
  /** How far a foot swings forward and back in the stride. */
  reach: 5,
  /** The knee is bent forward by `kneeBend`, and more by `kneeLift` of the foot's lift. */
  kneeBend: 0.5,
  kneeLift: 1,
  legThickness: 3,
  sock: { x: -1.5, width: 3 },
  shoe: { x: -1.5, width: 5 },
  shoulder: { x: 0, y: -24.5 },
  /**
   * The free arm while running: the elbow swings forward and back by `elbowSwing`, the forearm
   * points forward from it and rises by `forwardRise` as the arm comes forward.
   */
  elbow: { x: 0, y: -19.5 },
  elbowSwing: 3.5,
  forearm: { x: 3, y: 0.5, swing: 1.5, forwardRise: 3 },
  hangingHand: { x: 0.5, y: -16 },
  raisedFist: { x: 7.5, y: -37 },
};
/** Side-on the mouth shows its corner: up in a smile, down in a frown. */
const profileMouth = { x: 3, y: -30.5, width: 1.5, height: 0.6 };
const profileMouths: Record<Mood, readonly Shape[]> = {
  neutral: [profileMouth],
  happy: [profileMouth, { x: 4, y: -31.4, width: 1, height: 1 }],
  sad: [profileMouth, { x: 4, y: -29.9, width: 1, height: 1 }],
  shout: [{ x: 3, y: -31.4, width: 1.5, height: 1.5 }],
};
/** Racket positions seen side-on, facing right; any other pose is shown as `carry`. */
const profileRacketPoses: Partial<Record<SwingPose, RacketPose>> & { carry: RacketPose } = {
  carry: {
    handPoint: { x: 5, y: -18 },
    gripEnd: { x: 6.5, y: -20.5 },
    racketHead: { x: 8.5, y: -23.5, radiusX: 2.4, radiusY: 3.6 },
  },
  raise: {
    handPoint: { x: 3, y: -34 },
    gripEnd: { x: 3.5, y: -37 },
    racketHead: { x: 4, y: -40.5, radiusX: 2.4, radiusY: 3.6 },
  },
  droop: {
    handPoint: { x: 1, y: -15 },
    gripEnd: { x: 1.5, y: -11.5 },
    racketHead: { x: 2, y: -7.5, radiusX: 2.4, radiusY: 3.6 },
  },
};

function drawProfile(sprite: SpriteCanvas, palette: PlayerPalette, pose: CharacterPose): void {
  const direction = pose.facing === Facing.Right ? 1 : -1;
  const spot = (point: Spot): Spot => ({ x: point.x * direction, y: point.y });
  const box = (shape: Shape, color: string): void => {
    sprite.box(direction > 0 ? shape : { ...shape, x: -shape.x - shape.width }, color);
  };
  const drop = dropOf(pose);
  const isRacketArmNear = direction > 0;

  const drawLeg = (legIndex: number, color: string): void => {
    const foot = footOf(pose, legIndex);
    const footX = foot.forward * profile.reach;
    const footY = -foot.lift;
    const hip = { x: profile.hip.x, y: profile.hip.y + drop };
    const ankle = { x: footX, y: footY + sock.top };
    const knee = {
      x: (hip.x + ankle.x) / 2 + profile.kneeBend + foot.lift * profile.kneeLift,
      y: (hip.y + ankle.y) / 2,
    };
    sprite.stroke(spot(hip), spot(knee), color, profile.legThickness);
    sprite.stroke(spot(knee), spot(ankle), color, profile.legThickness);
    box(
      {
        x: footX + profile.sock.x,
        y: footY + sock.top,
        width: profile.sock.width,
        height: sock.height,
      },
      palette.socks,
    );
    const shoeX = footX + profile.shoe.x;
    box(
      { x: shoeX, y: footY + shoe.top, width: profile.shoe.width, height: shoe.height },
      palette.shoes,
    );
    box(
      { x: shoeX, y: footY + shoe.soleTop, width: profile.shoe.width, height: shoe.soleHeight },
      palette.shoesShade,
    );
  };

  const drawArm = (isRacketArm: boolean, color: string): void => {
    const from = spot(profile.shoulder);
    if (isRacketArm) {
      const racket = profileRacketPoses[pose.swing] ?? profileRacketPoses.carry;
      const handPoint = spot(racket.handPoint);
      sprite.stroke(from, handPoint, color);
      const racketHead = { ...racket.racketHead, ...spot(racket.racketHead) };
      drawRacketShape(sprite, palette, pose.scale, handPoint, spot(racket.gripEnd), racketHead);
      return;
    }
    if (pose.freeArm === FreeArm.Up) {
      const fist = profile.raisedFist;
      sprite.stroke(from, spot(fist), color);
      const size = raisedArm.fistSize;
      box({ x: fist.x - size / 2, y: fist.y - size / 2, width: size, height: size }, color);
      return;
    }
    if (pose.walkFrame === null) {
      sprite.stroke(from, spot(profile.hangingHand), color);
      return;
    }
    // The arm swings opposite to the leg on its side: the near leg has index 0.
    const isNear = !isRacketArmNear;
    const forward = footOf(pose, isNear ? 1 : 0).forward;
    const lowerArm = profile.forearm;
    const elbow = { x: profile.elbow.x + forward * profile.elbowSwing, y: profile.elbow.y };
    const hand = {
      x: elbow.x + lowerArm.x + forward * lowerArm.swing,
      y: elbow.y + lowerArm.y - Math.max(0, forward) * lowerArm.forwardRise,
    };
    sprite.stroke(from, spot(elbow), color);
    sprite.stroke(spot(elbow), spot(hand), color);
  };

  // Everything above the legs drops with the body; the legs reach down from the dropped hips.
  sprite.shiftY = drop;
  drawArm(!isRacketArmNear, palette.skinShade);
  sprite.shiftY = 0;
  drawLeg(1, palette.skinShade);
  drawLeg(0, palette.skin);

  sprite.shiftY = drop;
  box(profile.shorts, palette.shorts);
  box(profile.shortsShade, palette.shortsShade);
  box(profile.shirt, palette.shirt);
  box(profile.shirtShade, palette.shirtShade);
  box(profile.shirtLight, palette.shirtLight);
  if (pose.mood === Mood.Sad) {
    sprite.shiftY += hungHeadDrop;
  }
  box(profile.neck, palette.skinShade);
  const shading = headShading;
  sprite.oval({ ...profile.head, x: profile.head.x * direction }, (u, v) => {
    const forwardU = u * direction;
    if (forwardU < shading.hairLightU && v < shading.backHairLightV) {
      return palette.hairLight;
    }
    if (v < shading.hairlineV || (forwardU < profile.hairBackU && v < shading.napeV)) {
      return palette.hair;
    }
    return palette.skin;
  });
  box(profile.nose, palette.skin);
  box(profile.ear, palette.skinShade);
  box(eyeOf(profile.eye, pose.mood), colors.eyes);
  for (const shape of profileMouths[pose.mood]) {
    box(shape, mouthColorOf(palette, pose.mood));
  }
  if (palette.headband) {
    box(profile.headband, palette.headband);
  }

  sprite.shiftY = drop;
  drawArm(isRacketArmNear, palette.skin);
  sprite.shiftY = drop;
  box(profile.sleeve, palette.shirtLight);
}
