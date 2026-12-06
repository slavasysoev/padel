// The spectators: built like the players, each their own height, girth, hair, hat, clothes and
// what they hold; they sit or stand, sway, jump and cheer with the crowd's mood.
import type { CharacterPalette } from '../config/palettes.js';
import { colors, playerScale } from '../config/render.js';
import { crowdView, spectatorLooks, stands } from '../config/venue.js';
import {
  characterBytes,
  FreeArm,
  HairStyle,
  HatStyle,
  headingSteps,
  Held,
  Mood,
  quarterTurn,
  seatHeight,
  spriteGrid,
  Stance,
  Stride,
  SwingPose,
  type Appearance,
} from '../gfx/characterSprites.js';
import { contextOf, createCanvas } from '../gfx/canvas.js';
import { limitedDepthScale, projectToScreen } from '../gfx/projection.js';
import {
  drawSheetSprite,
  loadSpriteSheet,
  type SheetSprite,
  type SpriteSheet,
} from '../gfx/spriteSheet.js';
import { mixColors } from '../utils/color.js';
import { linearInterpolation } from '../utils/math.js';
import { integerHashRandom, pickByChance, randomPick } from '../utils/random.js';

export const CrowdMode = {
  Calm: 'calm',
  Tense: 'tense',
  Cheer: 'cheer',
} as const;
export type CrowdMode = (typeof CrowdMode)[keyof typeof CrowdMode];

/** Salts of the spectator's traits that don't change with the mood frame. */
const armsSalt = 99;
const standSalt = 98;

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

/** What the spectator does in a frame of the mood. */
type Action = {
  isStanding: boolean;
  /** Up in a jump or a sway, pixels. */
  lift: number;
  swing: SwingPose;
  lean: number;
  mood: Mood;
};

/**
 * The poses depend on the spectator's number, not on how the stands were filled; `standShare` of
 * the crowd stands.
 */
function actionOf(
  spectator: Spectator,
  mode: CrowdMode,
  frame: number,
  standShare: number,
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
    lift: 0,
    swing,
    lean: 0,
    mood: Mood.Neutral,
  };
  if (mode === CrowdMode.Calm) {
    return { ...calm, lift: trait < crowdView.calmBob && frame === 1 ? 1 : 0 };
  }
  if (mode === CrowdMode.Tense) {
    // Those still seated sit on the edge of their seats.
    return {
      ...calm,
      lift: now < crowdView.tenseBob ? 1 : 0,
      lean: isStanding ? 0 : 1,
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
    lift,
    swing: hasArmsUp ? cheeringSwingOf(spectator.appearance.held, isUpFrame) : swing,
    mood: isUpFrame ? Mood.Shout : Mood.Happy,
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

/** The spectator's sprite in the pose of the mood's frame: its name in the crowd sheet. */
export function spectatorSpriteName(
  spectator: Spectator,
  mode: CrowdMode,
  frame: number,
  standShare: number,
): string {
  return spriteNameOf(spectator, actionOf(spectator, mode, frame, standShare));
}

function stanceOf(action: Action): Stance {
  return action.isStanding ? Stance.Stand : Stance.Sit;
}

function spriteNameOf(spectator: Spectator, action: Action): string {
  return [spectator.index, stanceOf(action), action.swing, action.lean, action.mood].join('|');
}

/** The spectator's sprite in the pose of the mood's frame, to bake into the crowd sheet. */
export function bakeSpectatorSprite(
  spectator: Spectator,
  mode: CrowdMode,
  frame: number,
  standShare: number,
): SheetSprite {
  const action = actionOf(spectator, mode, frame, standShare);
  return stillCharacterSprite(
    spriteNameOf(spectator, action),
    spectator.palette,
    spectator.appearance,
    {
      scale: limitedDepthScale(spectator.y, playerScale) * spectator.height,
      facing: spectator.facing,
      stance: stanceOf(action),
      swing: action.swing,
      lean: action.lean,
      mood: action.mood,
    },
  );
}

/**
 * The spectator in the pose of the mood's frame: seated on the bench of their step, as high as
 * a seated player's hips at their depth, or standing in front of it.
 */
export function drawSpectator(
  spectator: Spectator,
  mode: CrowdMode,
  frame: number,
  standShare: number,
): void {
  const action = actionOf(spectator, mode, frame, standShare);
  const depth = limitedDepthScale(spectator.y, playerScale);
  const x = action.isStanding ? spectator.standX : spectator.seatX;
  const [screenX, screenY] = projectToScreen(x, spectator.y, spectator.z);
  // A child's feet hang above the step, a tall one's rest a little lower.
  let floorY = screenY;
  if (!action.isStanding) {
    floorY -= seatHeight * depth * (1 - spectator.height);
  }
  drawAtFeet(spriteNameOf(spectator, action), screenX, floorY - action.lift);
}

/** A pose kept still, without stepping or swinging; `facing`: 1 — to the screen's right, −1 — to the left. */
type StillPose = {
  scale: number;
  stance: Stance;
  swing: SwingPose;
  lean: number;
  mood: Mood;
  facing: number;
};

/** A spectator or the umpire, not running and not swinging, as a sprite of the crowd sheet. */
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
    scale: limitedDepthScale(spectator.y, playerScale) * spectator.height,
    facing: spectator.facing,
    stance: Stance.Stand,
    swing: SwingPose.Clap,
    lean: 1,
    mood: Mood.Shout,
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
  return characterBytes(palette, appearance, {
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
  });
}

/** The spectators' and the umpire's sprites: the same in every game, baked by `npm run sprites`. */
const crowdSheetPath = 'assets/crowd';
let crowdSheet: SpriteSheet | null = null;

/** Must be done before the crowd is drawn. */
export async function loadCrowdSheet(): Promise<void> {
  crowdSheet = await loadSpriteSheet(crowdSheetPath);
}

/** Draws the crowd sheet's character sprite with the feet at (x, floorY) on the screen. */
export function drawAtFeet(name: string, x: number, floorY: number): void {
  if (!crowdSheet) {
    throw new Error('the crowd sheet is not loaded');
  }
  drawSheetSprite(
    crowdSheet,
    name,
    Math.round(x) - spriteGrid.originX,
    Math.round(floorY) - spriteGrid.originY,
  );
}
