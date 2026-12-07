// The spectators: built like the players, each their own height, girth, hair, hat, clothes and
// what they hold; they sit or stand, sway, jump and cheer with the crowd's mood.
import type { CharacterPalette } from '../../config/palettes.js';
import { colors, playerScale } from '../../config/render.js';
import { crowdView, spectatorLooks, stands } from '../../config/venue.js';
import { characterBytes } from '../../gfx/character/sprite.js';
import {
  FreeArm,
  HairStyle,
  HatStyle,
  headingSteps,
  Held,
  Mood,
  quarterTurn,
  spriteGrid,
  Stance,
  strideCycle,
  Stride,
  SwingPose,
  type Appearance,
  type CharacterPose,
} from '../../gfx/character/types.js';
import { seatHeight } from '../../gfx/character/skeleton.js';
import { contextOf, createCanvas } from '../../gfx/canvas.js';
import { limitedDepthScale, projectToScreen } from '../../gfx/projection.js';
import { drawSheetSprite, type SheetSprite, type SpriteSheet } from '../../gfx/spriteSheet.js';
import { mixColors } from '../../utils/color.js';
import { degreesToRadians, linearInterpolation } from '../../utils/math.js';
import { integerHashRandom, pickByChance, randomPick } from '../../utils/random.js';
import { walkAt, walkFrames, type Walk } from './crowdArrival.js';

export const CrowdMode = {
  Calm: 'calm',
  Tense: 'tense',
  Cheer: 'cheer',
  Groan: 'groan',
} as const;
export type CrowdMode = (typeof CrowdMode)[keyof typeof CrowdMode];

/** Where a spectator looks along the court: toward the far end, straight on, or toward the near end. */
export const Gaze = {
  Far: 'far',
  Ahead: 'ahead',
  Near: 'near',
} as const;
export type Gaze = (typeof Gaze)[keyof typeof Gaze];
export const gazes: readonly Gaze[] = Object.values(Gaze);

/** Salts of the spectator's traits that don't change with the mood frame. */
const armsSalt = 99;
const standSalt = 98;
const delaySalt = 97;
/** Whether the spectator misses a hit is drawn with this salt plus the hit's number. */
const reactSalt = 1000;

/**
 * A spectator on a step of the stands: the seat, and the spot in front of it where they stand,
 * m; `facing` the court: 1 — to the screen's right, −1 — to the left. `index` fixes their poses.
 */
export type SpectatorPlace = {
  seatX: number;
  standX: number;
  y: number;
  z: number;
  row: number;
  facing: number;
  index: number;
};

/** A spectator at their place, as they look. */
export type Spectator = SpectatorPlace & {
  /** Times a player's height. */
  height: number;
  palette: CharacterPalette;
  appearance: Appearance;
};

/** The spectator's sprite scale: by depth and by their own height. */
export function spectatorScale(spectator: Spectator): number {
  return limitedDepthScale(spectator.y, playerScale) * spectator.height;
}

/** How the spectator at the place looks: drawn from `random`, the same every time it repeats. */
export function makeSpectator(place: SpectatorPlace, random: () => number): Spectator {
  const heights =
    random() < spectatorLooks.childChance ? spectatorLooks.childHeight : spectatorLooks.adultHeight;
  const held = pickByChance(
    [
      [Held.Phone, spectatorLooks.held.phone],
      [Held.Flag, spectatorLooks.held.flag],
    ],
    Held.Nothing,
    random,
  );
  const hatStyle = pickByChance(
    [
      [HatStyle.Cap, spectatorLooks.hat.cap],
      [HatStyle.SunHat, spectatorLooks.hat.sunHat],
    ],
    null,
    random,
  );
  return {
    ...place,
    height: linearInterpolation(heights.min, heights.max, random()),
    palette: makePalette(random),
    appearance: {
      girth: linearInterpolation(spectatorLooks.girth.min, spectatorLooks.girth.max, random()),
      hairStyle: pickByChance(
        [
          [HairStyle.Long, spectatorLooks.hair.long],
          [HairStyle.Ponytail, spectatorLooks.hair.ponytail],
          [HairStyle.Bald, spectatorLooks.hair.bald],
        ],
        HairStyle.Short,
        random,
      ),
      hat: hatStyle && { style: hatStyle, color: randomPick(colors.crowdHats, random) },
      hasTrousers: random() < spectatorLooks.trousers,
      hasBeard: false,
      hasGlasses: false,
      held,
      flagStripes: held === Held.Flag ? randomPick(colors.crowdFlags, random) : [],
    },
  };
}

function makePalette(random: () => number): CharacterPalette {
  const { light, shade } = spectatorLooks.tones;
  const lighter = (color: string): string => mixColors(color, colors.white, light);
  const darker = (color: string): string => mixColors(color, colors.black, shade);
  const shirt = randomPick(colors.crowdShirts, random);
  const skin = randomPick(colors.crowdSkin, random);
  const hair = randomPick(colors.crowdHair, random);
  const bottoms = randomPick(colors.crowdBottoms, random);
  const shoes = randomPick(colors.crowdShoes, random);
  return {
    hair,
    hairLight: lighter(hair),
    skin,
    skinShade: darker(skin),
    shirt,
    shirtLight: lighter(shirt),
    shirtShade: darker(shirt),
    shorts: bottoms,
    shortsShade: darker(bottoms),
    shoes,
    shoesShade: darker(shoes),
    // White socks on every spectator would speckle the stands.
    socks: shoes,
    headband: null,
    racketStrings: colors.white,
  };
}

/**
 * Where the crowd looks: at `y` m along the court (null — straight on) since hit number `hit`,
 * before it at `previousY`; `stage` steps of the spectators' delays have passed since the hit.
 * The ball is at `ballY` m (null — not in play), over the stands' segment `ballStretch` if any.
 * The crest of a wave is at `waveY` m along the court; null — no wave.
 */
export type CrowdLook = {
  y: number | null;
  previousY: number | null;
  hit: number;
  stage: number;
  ballY: number | null;
  ballStretch: { fromY: number; toY: number } | null;
  waveY: number | null;
};

/**
 * Where the spectator looks at the crowd's look: those under the ball watch it, the others turn
 * after their own delay, or not at all.
 */
export function gazeAt(spectator: SpectatorPlace, look: CrowdLook): Gaze {
  const { ballStretch } = look;
  if (ballStretch && spectator.y >= ballStretch.fromY && spectator.y <= ballStretch.toY) {
    return gazeToward(spectator, look.ballY);
  }
  const { delaySteps, ignoreShare } = crowdView.look;
  const reacts = integerHashRandom(spectator.index, reactSalt + look.hit) >= ignoreShare;
  const delay = Math.floor(integerHashRandom(spectator.index, delaySalt) * (delaySteps + 1));
  return gazeToward(spectator, reacts && look.stage >= delay ? look.y : look.previousY);
}

/**
 * Where the spectator looks when they watch the court at `lookY` m (null — straight on):
 * toward it, unless it is within the dead zone.
 */
export function gazeToward(spectator: { y: number }, lookY: number | null): Gaze {
  if (lookY === null || Math.abs(lookY - spectator.y) <= crowdView.lookDeadZone) {
    return Gaze.Ahead;
  }
  return lookY < spectator.y ? Gaze.Far : Gaze.Near;
}

/** What the spectator does in a frame of the mood. */
type Action = {
  isStanding: boolean;
  gaze: Gaze;
  /** Up in a jump or a sway, pixels. */
  lift: number;
  swing: SwingPose;
  lean: number;
  mood: Mood;
};

/**
 * The poses depend on the spectator's number, not on how the stands were filled; `standShare` of
 * the crowd stands. Cheering, they look straight on whatever `gaze` is.
 */
function actionOf(
  spectator: Spectator,
  mode: CrowdMode,
  frame: number,
  standShare: number,
  gaze: Gaze,
): Action {
  const { index } = spectator;
  const trait = integerHashRandom(index, 0);
  const now = integerHashRandom(index, frame + 1);
  const { frontRowStand } = crowdView;
  const rowWeight = linearInterpolation(
    frontRowStand,
    2 - frontRowStand,
    spectator.row / (stands.rows - 1),
  );
  const isStanding = integerHashRandom(index, standSalt) < standShare * rowWeight;
  const swing = spectator.appearance.held === Held.Phone ? SwingPose.Film : SwingPose.Rest;
  const calm = {
    isStanding,
    gaze,
    lift: 0,
    swing,
    lean: 0,
    mood: Mood.Neutral,
  };
  if (mode === CrowdMode.Calm) {
    // Out of sync: half sway up in one frame, half in the other.
    return { ...calm, lift: trait < crowdView.calmBob && (index + frame) % 2 === 1 ? 1 : 0 };
  }
  if (mode === CrowdMode.Tense) {
    // Those still seated sit on the edge of their seats.
    return {
      ...calm,
      lift: now < crowdView.tenseBob ? 1 : 0,
      lean: isStanding ? 0 : 1,
    };
  }
  if (mode === CrowdMode.Groan) {
    // Some clutch their heads, the rest sit back.
    const hasHandsUp =
      spectator.appearance.held === Held.Nothing &&
      integerHashRandom(index, armsSalt) < crowdView.groanHeads;
    return {
      ...calm,
      gaze: Gaze.Ahead,
      swing: hasHandsUp ? SwingPose.Despair : swing,
      lean: isStanding ? 0 : -1,
      mood: Mood.Sad,
    };
  }
  const hasArmsUp = isStanding && integerHashRandom(index, armsSalt) < crowdView.cheerArms;
  const isUpFrame = (index + frame) % 2 === 0;
  // Those raising their arms jump out of sync: half in one frame, half in the other.
  let lift = 0;
  if (hasArmsUp && isUpFrame) {
    lift = crowdView.jump.high;
  } else if (now < crowdView.lowLiftChance) {
    lift = crowdView.jump.low;
  }
  return {
    ...calm,
    gaze: Gaze.Ahead,
    lift,
    swing: hasArmsUp ? cheeringSwingOf(spectator.appearance.held, isUpFrame) : swing,
    mood: isUpFrame ? Mood.Shout : Mood.Happy,
  };
}

/** On the crest of a wave: up on their feet with the arms raised. */
function waveActionOf(spectator: Spectator): Action {
  return {
    isStanding: true,
    gaze: Gaze.Ahead,
    lift: crowdView.jump.high,
    swing: cheeringSwingOf(spectator.appearance.held, true),
    lean: 0,
    mood: Mood.Shout,
  };
}

/** Hands thrown up and clapping by turns; but the phone keeps filming, and a flag waves. */
function cheeringSwingOf(held: Held, isUpFrame: boolean): SwingPose {
  if (held === Held.Phone) {
    return SwingPose.Film;
  }
  if (held === Held.Flag) {
    return isUpFrame ? SwingPose.Raise : SwingPose.Hold;
  }
  return isUpFrame ? SwingPose.Cheer : SwingPose.Clap;
}

/** The spectator's sprite in the pose of the mood's frame: its name in their sheet. */
export function spectatorSpriteName(
  spectator: Spectator,
  mode: CrowdMode,
  frame: number,
  standShare: number,
  gaze: Gaze,
): string {
  return spriteNameOf(spectator, actionOf(spectator, mode, frame, standShare, gaze));
}

function stanceOf(action: Action): Stance {
  return action.isStanding ? Stance.Stand : Stance.Sit;
}

function spriteNameOf(spectator: Spectator, action: Action): string {
  return [
    spectator.index,
    stanceOf(action),
    action.swing,
    action.lean,
    action.mood,
    action.gaze,
  ].join('|');
}

export function bakeSpectatorSprite(
  spectator: Spectator,
  mode: CrowdMode,
  frame: number,
  standShare: number,
  gaze: Gaze,
): SheetSprite {
  return bakeAction(spectator, actionOf(spectator, mode, frame, standShare, gaze));
}

export function bakeWaveSprite(spectator: Spectator): SheetSprite {
  return bakeAction(spectator, waveActionOf(spectator));
}

function bakeAction(spectator: Spectator, action: Action): SheetSprite {
  return stillCharacterSprite(
    spriteNameOf(spectator, action),
    spectator.palette,
    spectator.appearance,
    {
      scale: spectatorScale(spectator),
      facing: spectator.facing,
      stance: stanceOf(action),
      swing: action.swing,
      lean: action.lean,
      mood: action.mood,
      gaze: action.gaze,
    },
  );
}

/**
 * The spectator in the pose of the mood's frame: seated on the bench of their step, as high as
 * a seated player's hips at their depth, or standing in front of it, looking where the
 * crowd does.
 */
export function drawSpectator(
  spectator: Spectator,
  sheet: SpriteSheet,
  mode: CrowdMode,
  frame: number,
  standShare: number,
  look: CrowdLook,
): void {
  const isOnWave =
    look.waveY !== null && Math.abs(spectator.y - look.waveY) < crowdView.wave.halfWidth;
  let action: Action;
  if (isOnWave) {
    action = waveActionOf(spectator);
  } else {
    action = actionOf(spectator, mode, frame, standShare, gazeAt(spectator, look));
  }
  const depth = limitedDepthScale(spectator.y, playerScale);
  const x = action.isStanding ? spectator.standX : spectator.seatX;
  const [screenX, screenY] = projectToScreen(x, spectator.y, spectator.z);
  // A child's feet hang above the step, a tall one's rest a little lower.
  let floorY = screenY;
  if (!action.isStanding) {
    floorY -= seatHeight * depth * (1 - spectator.height);
  }
  drawAtFeet(sheet, spriteNameOf(spectator, action), screenX, floorY - action.lift);
}

function walkSpriteName(spectator: Spectator, strideIndex: number): string {
  return [spectator.index, 'walk', strideIndex].join('|');
}

/** The spectator's sprite in a frame of the walk to their seat, to bake into their sheet. */
export function bakeWalkSprite(spectator: Spectator, strideIndex: number): SheetSprite {
  // Which way they walk is the same all the way in.
  const heading = walkAt(spectator.y, 0)?.heading ?? 0;
  const bytes = characterBytes(spectator.palette, spectator.appearance, {
    ...stillPoseOf({
      scale: spectatorScale(spectator),
      facing: spectator.facing,
      stance: Stance.Stand,
      swing: SwingPose.Rest,
      lean: 0,
      mood: Mood.Neutral,
      gaze: Gaze.Ahead,
    }),
    heading,
    strideFrame: (strideIndex * strideCycle.frames) / walkFrames,
  });
  const name = walkSpriteName(spectator, strideIndex);
  return { name, width: spriteGrid.width, height: spriteGrid.height, bytes };
}

/** The spectator on the way to their seat, along the front of their step. */
export function drawWalker(spectator: Spectator, sheet: SpriteSheet, walk: Walk): void {
  const [x, y] = projectToScreen(spectator.standX, walk.y, spectator.z);
  drawAtFeet(sheet, walkSpriteName(spectator, walk.strideIndex), x, y);
}

/** A pose kept still, without stepping or swinging; `facing`: 1 — to the screen's right, −1 — to the left. */
type StillPose = {
  scale: number;
  stance: Stance;
  swing: SwingPose;
  lean: number;
  mood: Mood;
  gaze: Gaze;
  facing: number;
};

/** A spectator or the umpire, not running and not swinging, as a sprite to pack into a sheet. */
export function stillCharacterSprite(
  name: string,
  palette: CharacterPalette,
  appearance: Appearance,
  pose: StillPose,
): SheetSprite {
  const bytes = stillCharacterBytes(palette, appearance, pose);
  return { name, width: spriteGrid.width, height: spriteGrid.height, bytes };
}

/**
 * The spectator struck by the ball, as a live sprite: on their feet, as tall as the baked one
 * they cover, hunched over the pain and yelling.
 */
export function struckSpectatorImage(spectator: Spectator): HTMLCanvasElement {
  const bytes = stillCharacterBytes(spectator.palette, spectator.appearance, {
    scale: spectatorScale(spectator),
    facing: spectator.facing,
    stance: Stance.Stand,
    swing: SwingPose.Clap,
    lean: 1,
    mood: Mood.Shout,
    gaze: Gaze.Ahead,
  });
  const canvas = createCanvas(spriteGrid.width, spriteGrid.height);
  contextOf(canvas).putImageData(new ImageData(bytes, spriteGrid.width, spriteGrid.height), 0, 0);
  return canvas;
}

function stillCharacterBytes(
  palette: CharacterPalette,
  appearance: Appearance,
  pose: StillPose,
): Uint8ClampedArray<ArrayBuffer> {
  return characterBytes(palette, appearance, stillPoseOf(pose));
}

function stillPoseOf(pose: StillPose): CharacterPose {
  return {
    scale: pose.scale,
    heading: pose.facing > 0 ? quarterTurn : headingSteps - quarterTurn,
    strideFrame: null,
    stride: Stride.Walk,
    stepHeading: 0,
    swing: pose.swing,
    swingTo: pose.swing,
    swingBlend: 0,
    stance: pose.stance,
    lean: pose.lean,
    freeArm: FreeArm.Hang,
    mood: pose.mood,
    headYaw: headYawOf(pose),
  };
}

/** The head turned toward the near end of the court (+) or the far one (−) from a side-on body. */
function headYawOf(pose: StillPose): number {
  const way = { [Gaze.Far]: -1, [Gaze.Ahead]: 0, [Gaze.Near]: 1 }[pose.gaze];
  return pose.facing * way * degreesToRadians(crowdView.headTurn);
}

/** Draws a character sprite of the sheet with the feet at (x, floorY) on the screen. */
export function drawAtFeet(sheet: SpriteSheet, name: string, x: number, floorY: number): void {
  drawSheetSprite(
    sheet,
    name,
    Math.round(x) - spriteGrid.originX,
    Math.round(floorY) - spriteGrid.originY,
  );
}
