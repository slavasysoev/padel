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

/** Low… — the underhand serve swing, over… — the overhead bandeja and smash. */
export const SwingPose = {
  Rest: 'rest',
  Back: 'back',
  Hit: 'hit',
  Follow: 'follow',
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

export type CharacterPose = {
  /** Depth scale: 1 near the camera, smaller farther away. */
  scale: number;
  /** Walk cycle frame 0..3: 1 — left foot up, 3 — right foot up. */
  legPhase: number;
  swing: SwingPose;
  stance: Stance;
  /** Seen from the front (the far team) or from the back (the near team). */
  facesCamera: boolean;
  /** Screen side of the racket arm: 1 right, -1 left. */
  hand: number;
};

type Shape = { x: number; y: number; width: number; height: number };
type Spot = { x: number; y: number };
type Oval = { x: number; y: number; radiusX: number; radiusY: number };

const stepLift = 2;
/** Arm swing while walking: the arms move opposite to the legs. */
const armSwingByLegPhase = [0, 1, 0, -1];

const legs = [
  { x: -4.5, shoeShift: -1, liftPhase: 1 },
  { x: 1.5, shoeShift: 0, liftPhase: 3 },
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
const mouth = { x: -0.5, y: -30.5, width: 1, height: 0.6 };
const leftEar = { x: -5.6, y: -34, width: 1, height: 2 };
const rightEar = { x: 4.6, y: -34, width: 1, height: 2 };
const headband = { x: -5, y: -36.5, width: 10, height: 1.3 };

const shoulder = { x: 7, y: -24.5 };
const gripThickness = 1.2;
/** Inside this squared radius of the racket head are the strings, outside — the frame. */
const racketStringsRadius = 0.5;

/** Racket positions for the hand side 1; x is mirrored for the other hand. */
type RacketPose = { handPoint: Spot; gripEnd: Spot; racketHead: Oval };
const racketPoses: Record<SwingPose, RacketPose> = {
  rest: {
    handPoint: { x: 7, y: -15.5 },
    gripEnd: { x: 8, y: -20 },
    racketHead: { x: 8.5, y: -23.5, radiusX: 2.8, radiusY: 3.6 },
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
  const key = `${pose.scale}|${pose.legPhase}|${pose.swing}|${pose.stance}|${pose.facesCamera}|${pose.hand}`;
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

function buildCharacter(palette: PlayerPalette, pose: CharacterPose): HTMLCanvasElement {
  const sprite = new SpriteCanvas(pose.scale);
  const armSwing = armSwingByLegPhase[pose.legPhase];

  const stance = stances[pose.stance];
  // A step forward goes up the screen when seen from the back, down when facing the camera.
  const stepY = (pose.facesCamera ? 1 : -1) * stance.step;
  for (const { x: legX, shoeShift, liftPhase } of legs) {
    const isLeftLeg = legX < 0;
    const x = legX + (isLeftLeg ? -stance.spread : stance.spread);
    const isFrontLeg = isLeftLeg === pose.hand > 0;
    const footY = (pose.legPhase === liftPhase ? -stepLift : 0) + (isFrontLeg ? stepY : 0);
    const top = leg.top + stance.drop;
    const length = footY + sock.top - top;
    sprite.box({ x, y: top, width: leg.width, height: length }, palette.skin);
    sprite.box(
      { x: x + leg.shadeX, y: top, width: leg.shadeWidth, height: length },
      palette.skinShade,
    );
    sprite.box({ x, y: footY + sock.top, width: leg.width, height: sock.height }, palette.socks);
    const shoeX = x + shoeShift;
    sprite.box(
      { x: shoeX, y: footY + shoe.top, width: shoe.width, height: shoe.height },
      palette.shoes,
    );
    sprite.box(
      { x: shoeX, y: footY + shoe.soleTop, width: shoe.width, height: shoe.soleHeight },
      palette.shoesShade,
    );
  }

  sprite.shiftY = stance.drop;
  sprite.box(shorts, palette.shorts);
  sprite.box(shortsShade, palette.shortsShade);
  sprite.box(shortsSeam, palette.shortsShade);
  sprite.box(shirt, palette.shirt);
  sprite.box(shirtLight, palette.shirtLight);
  sprite.box(shirtShade, palette.shirtShade);
  if (pose.facesCamera) {
    sprite.box(frontNeckline, palette.skin);
    sprite.box(frontNecklineTip, palette.skin);
    sprite.box(frontLogo, palette.shirtLight);
  } else {
    sprite.box(backCollar, palette.shirtShade);
    sprite.box(backStripe, palette.shirtLight);
  }

  // Arms: the racket arm hangs only at rest; while swinging it is drawn with the racket.
  for (const side of [-1, 1]) {
    const x = side < 0 ? arm.leftX : arm.rightX;
    const sleeveColor = side < 0 ? palette.shirtLight : palette.shirtShade;
    sprite.box({ x, y: arm.sleeveTop, width: arm.width, height: arm.sleeveHeight }, sleeveColor);
    if (side !== pose.hand || pose.swing === SwingPose.Rest) {
      const swing = side * -armSwing;
      sprite.box(
        { x, y: forearm.top + swing, width: arm.width, height: forearm.height },
        side < 0 ? palette.skin : palette.skinShade,
      );
    }
  }

  sprite.box(neck, palette.skinShade);
  drawHead(sprite, palette, pose.facesCamera);
  drawRacket(sprite, palette, pose, armSwing);

  sprite.outline(colors.outline);
  return sprite.toCanvas();
}

function drawHead(sprite: SpriteCanvas, palette: PlayerPalette, facesCamera: boolean): void {
  const shading = headShading;
  if (facesCamera) {
    sprite.oval(head, (u, v) => {
      if (u < shading.hairLightU && v < shading.hairLightV) {
        return palette.hairLight;
      }
      if (v < shading.hairlineV || (Math.abs(u) > shading.sideHairU && v < shading.sideHairV)) {
        return palette.hair;
      }
      return u > shading.cheekShadeU ? palette.skinShade : palette.skin;
    });
    for (const eye of eyes) {
      sprite.box(eye, colors.eyes);
    }
    sprite.box(mouth, palette.skinShade);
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

function drawRacket(
  sprite: SpriteCanvas,
  palette: PlayerPalette,
  pose: CharacterPose,
  armSwing: number,
): void {
  const hand = pose.hand;
  const racket = racketPoses[pose.swing];
  const mirror = (spot: Spot): Spot => ({ x: spot.x * hand, y: spot.y });
  const handPoint = mirror(racket.handPoint);
  if (pose.swing === SwingPose.Rest) {
    // The racket hangs from the hand, which swings with the walk.
    handPoint.y -= hand * armSwing;
  }
  const racketHead: Oval = { ...racket.racketHead, x: racket.racketHead.x * hand };
  const armColor = hand > 0 ? palette.skinShade : palette.skin;
  const drawArm = (): void => {
    if (pose.swing !== SwingPose.Rest) {
      sprite.stroke(mirror(shoulder), handPoint, armColor);
    }
  };
  const drawRacketItself = (): void => {
    sprite.stroke(handPoint, mirror(racket.gripEnd), colors.racketGrip, gripThickness);
    sprite.oval(racketHead, (u, v) => {
      if (u * u + v * v > racketStringsRadius) {
        return colors.racketFrame;
      }
      const column = Math.round((u + 1) * racketHead.radiusX * pose.scale);
      const row = Math.round((v + 1) * racketHead.radiusY * pose.scale);
      return (column + row) % 2 ? palette.racketStrings : colors.racketStringsLight;
    });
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
