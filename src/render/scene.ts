import { abilityCost, manaSpec, stomp } from '../config/abilities.js';
import { cameraPan } from '../config/camera.js';
import { backWallHeight, courtLength, courtWidth, netHeight, netY } from '../config/court.js';
import { playerPalettes } from '../config/palettes.js';
import { celebration, runAcross, swingTime } from '../config/players.js';
import {
  ballShadowHighZ,
  bigBallDepthScale,
  bodyTints,
  bounceMarkAlpha,
  colors,
  effects,
  hops,
  playerScale,
  type ShadowCaster,
  turnToGlassDistance,
  walkAnimationFps,
} from '../config/render.js';
import {
  characterHeight,
  characterSprite,
  Facing,
  FreeArm,
  isSideOn,
  Mood,
  walkCycle,
  spriteGrid,
  Stance,
  Stride,
  SwingPose,
  type CharacterPose,
} from '../gfx/characterSprites.js';
import { contextOf, createCanvas, drawingContext, renderOffscreen } from '../gfx/canvas.js';
import { Align, drawText, glyphHeight, textWidth } from '../gfx/font.js';
import {
  drawBitmap,
  drawCross,
  drawLine,
  drawRectangle,
  drawSprite,
  fillEllipse,
  fillPolygon,
} from '../gfx/primitives.js';
import {
  crossCourtWall,
  depthScale,
  limitedDepthScale,
  projectToScreen,
} from '../gfx/projection.js';
import { ballSprites, markerSprite } from '../gfx/sprites.js';
import { chargeHint, serve } from '../config/shots.js';
import { abilityCharge, isAbilityReady } from '../game/abilities.js';
import { chargeFraction } from '../game/charge.js';
import { chargeHintRange } from '../game/chargeHint.js';
import { courtHalfOf, distanceFrom, distanceToNet, forwardOf } from '../game/geometry.js';
import { partnerOf } from '../game/players.js';
import { servePlan } from '../game/serve.js';
import { isOverheadStyle } from '../game/shots.js';
import {
  ball,
  type Celebration,
  celebrationOf,
  displayState,
  matchState,
  rallyState,
  timeSinceLastHit,
} from '../game/state.js';
import { Ability, GameMode, Phase, SwingStyle, type Ball, type Player } from '../game/types.js';
import type { Point } from '../utils/geometry.js';
import { blinkFrame, fullTurn } from '../utils/math.js';
import { light } from './lighting.js';
import type { Theme } from './themes/theme.js';

const markerBobFps = 4;
const landingBlinkFps = 8;
/** Swing progress at which the racket comes forward, and the follow-through starts. */
const frontPhase = 0.3;
const followPhase = 0.7;
const scaleStep = 10;
/** Gaps above the head: the human marker, the player number, the charge bar, the shout bubble. */
const markerGap = 7;
const playerNumberGap = 10;
const shoutBubble = { gap: 3, padding: 2 };
/** Players this close to the net after the match have come to tap rackets, m. */
const atNetDistance = 0.6;
/** Partners this much farther apart than the high-five distance still reach each other, m. */
const highFiveSlack = 0.15;
const chargeBarGap = 6;
const chargeBarWidth = 16;
const chargeBarFrameHeight = 4;
/**
 * The mana bar right above the head, as wide as the charge bar: the space it takes, the rest is
 * drawn that much higher; how fast the ability's icon blinks when ready.
 */
const abilityBarSpace = 5;
const abilityBlinkFps = 4;
/** The ability's icon left of the mana bar, a pixel a character, from the top row down. */
const abilityIcons: Record<Ability, readonly string[]> = {
  [Ability.PowerShot]: ['...##', '..##.', '.####', '.##..', '##...'],
  [Ability.Stomp]: ['.##..', '.##..', '.##..', '.####', '#...#'],
  [Ability.CurveShot]: ['..##.', '.#..#', '.#...', '.#...', '..##.'],
  [Ability.HeavyShot]: ['.###.', '.#.#.', '#####', '#####', '#####'],
  [Ability.FireBall]: ['..#..', '.##..', '.###.', '#####', '.###.'],
  [Ability.Decoy]: ['##...', '##...', '.....', '...##', '...##'],
  [Ability.Freeze]: ['#.#.#', '.###.', '##.##', '.###.', '#.#.#'],
  [Ability.ManaDrain]: ['#...#', '##.##', '.###.', '..#..', '..#..'],
  [Ability.TimeSlow]: ['#####', '.###.', '..#..', '.#.#.', '#####'],
  [Ability.Dash]: ['#.#..', '.#.#.', '..#.#', '.#.#.', '#.#..'],
  [Ability.Shield]: ['#####', '#####', '#####', '.###.', '..#..'],
  [Ability.LongArms]: ['.....', '.#.#.', '#####', '.#.#.', '.....'],
  [Ability.Anthem]: ['..###', '..#.#', '..#.#', '###.#', '###..'],
  [Ability.Berserk]: ['#.#.#', '#####', '#####', '#####', '.###.'],
};
const abilityIconSize = 5;
const ballShadowRadius = 2;
const bounceMarkHalfWidth = 2;
const landingMarkX = 3;
/** Serve aim line dashes, pixels. */
const aimDash = { drawn: 3, skipped: 2 };

const netPostOverhang = 0.1;
const netPostHeight = 1.0;
/** Net post in pixels: outlined, 2 wide inside. */
const netPostOutlineWidth = 4;
const netTapeThickness = 2;
const nearWallBaseZ = 0.05;
const nearWallFrameThickness = 2;

const ballPalette = { o: colors.outline, y: colors.ball, s: colors.ballShade, w: colors.ballGlint };

let netLayer: HTMLCanvasElement | null = null;
const foregroundLayers = new Map<Theme, HTMLCanvasElement>();

function bakeWithPanMargin(draw: () => void): HTMLCanvasElement {
  return renderOffscreen(draw, cameraPan.marginX, cameraPan.marginY);
}

function drawLayer(layer: HTMLCanvasElement): void {
  drawingContext.drawImage(layer, -cameraPan.marginX, -cameraPan.marginY);
}

/** The net is drawn between the halves when sorting by depth. */
export function drawNet(): void {
  netLayer ??= bakeWithPanMargin(() => {
    const quad = crossCourtWall(netY, netHeight);
    const [, , topRight, topLeft] = quad;
    fillPolygon(quad, colors.netFill);
    fillPolygon(quad, colors.netMesh, (x, y) => (x + y) % 2 === 0);
    drawLine(topLeft, topRight, colors.netTape, netTapeThickness);
    drawLine(
      [topLeft[0], topLeft[1] + netTapeThickness],
      [topRight[0], topRight[1] + netTapeThickness],
      colors.netTapeShade,
    );
    for (const x of [-netPostOverhang, courtWidth + netPostOverhang]) {
      const [bottomX, bottomY] = projectToScreen(x, netY, 0);
      const top = projectToScreen(x, netY, netPostHeight)[1];
      drawRectangle(bottomX - 2, top - 1, netPostOutlineWidth, bottomY - top + 2, colors.outline);
      drawRectangle(bottomX - 1, top, 2, bottomY - top, colors.netPost);
    }
  });
  drawLayer(netLayer);
}

/** Near glass (frame only) and the theme's foreground, in front of everything. */
export function drawForeground(theme: Theme): void {
  let foregroundLayer = foregroundLayers.get(theme);
  if (!foregroundLayer) {
    foregroundLayer = bakeWithPanMargin(() => {
      for (const x of [0, courtWidth]) {
        drawLine(
          projectToScreen(x, courtLength, 0),
          projectToScreen(x, courtLength, backWallHeight),
          colors.nearWallFrame,
          nearWallFrameThickness,
        );
      }
      drawLine(
        projectToScreen(0, courtLength, nearWallBaseZ),
        projectToScreen(courtWidth, courtLength, nearWallBaseZ),
        colors.nearWallBase,
        nearWallFrameThickness,
      );
      theme.drawForeground();
    });
    foregroundLayers.set(theme, foregroundLayer);
  }
  drawLayer(foregroundLayer);
}

type BodyPose = Pick<CharacterPose, 'swing' | 'stance' | 'freeArm' | 'mood'>;
type SwingAndStance = Pick<CharacterPose, 'swing' | 'stance'>;

/** The whole body: celebrating after a point, or playing — the face open while shouting. */
function bodyPoseOf(
  player: Player,
  afterPoint: Celebration | null,
  facing: Facing,
  isTurned: boolean,
): BodyPose {
  if (afterPoint) {
    return celebrationPoseOf(player, afterPoint, facing);
  }
  return {
    ...swingPoseOf(player, player.isBackhand !== isTurned),
    freeArm: FreeArm.Hang,
    mood: player.shoutRemaining > 0 ? Mood.Shout : Mood.Neutral,
  };
}

/**
 * Racket and legs for the swing. The serve by the padel rules: knees bent and the racket low
 * behind while charging and while the dropped ball falls; on its bounce a step in and an
 * underhand swing. A bandeja and a smash are hit overhead, a volley with a short punch.
 * Between the swings the racket is held up, ready.
 */
function swingPoseOf(player: Player, isBackhand: boolean): SwingAndStance {
  if (player === rallyState.server && matchState.phase === Phase.Serve) {
    const release = rallyState.serveRelease;
    if (release && release.elapsed >= serve.dropTime) {
      return { swing: SwingPose.LowHit, stance: Stance.Lunge };
    }
    if (release || player.isCharging) {
      return { swing: SwingPose.LowBack, stance: Stance.Crouch };
    }
    return { swing: SwingPose.Rest, stance: Stance.Stand };
  }
  if (player.swingRemaining <= 0) {
    const isPlaying = matchState.phase === Phase.Rally || matchState.phase === Phase.Serve;
    if (player.isMoving) {
      return { swing: SwingPose.Carry, stance: Stance.Stand };
    }
    // Standing still during play: knees bent, ready for the ball.
    return isPlaying
      ? { swing: SwingPose.Carry, stance: Stance.Crouch }
      : { swing: SwingPose.Rest, stance: Stance.Stand };
  }
  const progress = swingProgressOf(player);
  const style = player.swingStyle;
  if (style === SwingStyle.Serve) {
    return {
      swing: progress < followPhase ? SwingPose.LowHit : SwingPose.Follow,
      stance: Stance.Lunge,
    };
  }
  if (isOverheadStyle(style)) {
    // The smash pushes off and lands with knees bent, and is stretched out in the air.
    const isInAir = progress >= frontPhase && progress < followPhase;
    const stance = style === SwingStyle.Smash && !isInAir ? Stance.Crouch : Stance.Stand;
    if (progress < frontPhase) {
      return { swing: SwingPose.OverBack, stance };
    }
    return { swing: progress < followPhase ? SwingPose.OverHit : SwingPose.Follow, stance };
  }
  if (style === SwingStyle.Volley) {
    // A short punch with knees bent: no big backswing, no follow-through.
    if (progress < frontPhase) {
      const swing = isBackhand ? SwingPose.BackhandVolleyBack : SwingPose.VolleyBack;
      return { swing, stance: Stance.Crouch };
    }
    const swing = isBackhand ? SwingPose.BackhandVolleyHit : SwingPose.VolleyHit;
    return { swing, stance: Stance.Crouch };
  }
  if (progress < frontPhase) {
    return { swing: isBackhand ? SwingPose.BackhandBack : SwingPose.Back, stance: Stance.Stand };
  }
  const hasLunge = player.lungeX !== 0 || player.lungeY !== 0;
  let swing: SwingPose = isBackhand ? SwingPose.BackhandFollow : SwingPose.Follow;
  if (progress < followPhase) {
    swing = isBackhand ? SwingPose.BackhandHit : SwingPose.Hit;
  }
  return { swing, stance: hasLunge ? Stance.Lunge : Stance.Stand };
}

/**
 * After a point the winners cheer with both arms up, then high-five their partner with the arm
 * toward them; the losers hang their heads and rackets. After the match everyone walks to the
 * net and taps rackets with the opponent across it.
 */
function celebrationPoseOf(player: Player, afterPoint: Celebration, facing: Facing): BodyPose {
  const isWinner = player.team === afterPoint.winner;
  let mood: Mood = isWinner ? Mood.Happy : Mood.Sad;
  if (player.shoutRemaining > 0) {
    mood = Mood.Shout;
  }
  const pose = (swing: SwingPose, freeArm: FreeArm = FreeArm.Hang): BodyPose => ({
    swing,
    stance: Stance.Stand,
    freeArm,
    mood,
  });
  if (afterPoint.elapsed < celebration.cheerTime) {
    return isWinner ? pose(SwingPose.Raise, FreeArm.Up) : pose(SwingPose.Droop);
  }
  if (matchState.phase === Phase.GameOver) {
    if (distanceToNet(player.y) < atNetDistance) {
      return pose(SwingPose.Raise);
    }
    return pose(isWinner ? SwingPose.Carry : SwingPose.Droop);
  }
  if (!isWinner) {
    return pose(SwingPose.Droop);
  }
  const partner = highFivePartnerOf(player, afterPoint);
  if (!partner) {
    return pose(SwingPose.Carry);
  }
  // Side-on the free arm goes up toward the partner in front.
  if (isSideOn(facing)) {
    return pose(SwingPose.Carry, FreeArm.Up);
  }
  // Screen x grows with the court's x.
  const isPartnerOnRacketSide = Math.sign(partner.x - player.x) === handOf(facing);
  return isPartnerOnRacketSide ? pose(SwingPose.Raise) : pose(SwingPose.Carry, FreeArm.Up);
}

/** The partner the player high-fives after a won point, once they have come together. */
function highFivePartnerOf(player: Player, afterPoint: Celebration): Player | null {
  const partner = partnerOf(player);
  if (
    !partner ||
    player.team !== afterPoint.winner ||
    matchState.phase === Phase.GameOver ||
    afterPoint.elapsed < celebration.cheerTime ||
    distanceFrom(player, partner.x, partner.y) > celebration.highFiveDistance + highFiveSlack
  ) {
    return null;
  }
  return partner;
}

/**
 * Which way the player looks. In play, toward the net, or back to the glass for a ball behind
 * them; side-on when running across the court. After a point the way they walk, and to the
 * partner for a high-five.
 */
function facingOf(player: Player, afterPoint: Celebration | null, isTurned: boolean): Facing {
  if (afterPoint) {
    if (player.isMoving) {
      return facingAlong(player.velocityX, player.velocityY);
    }
    const partner = highFivePartnerOf(player, afterPoint);
    if (partner) {
      return facingAlong(partner.x - player.x, partner.y - player.y);
    }
  } else if (
    player.isMoving &&
    player.swingRemaining <= 0 &&
    player.runAcrossElapsed >= runAcross.turnDelay
  ) {
    return player.velocityX > 0 ? Facing.Right : Facing.Left;
  }
  return (player.team === 1) !== isTurned ? Facing.Front : Facing.Back;
}

/** Side-on for a direction mostly across the court; otherwise toward or away from the camera. */
function facingAlong(deltaX: number, deltaY: number): Facing {
  if (Math.abs(deltaX) >= Math.abs(deltaY)) {
    return deltaX > 0 ? Facing.Right : Facing.Left;
  }
  // The camera looks along −y.
  return deltaY > 0 ? Facing.Front : Facing.Back;
}

/** The player turns to the back glass to follow a ball that got behind them. */
function isTurnedToGlass(player: Player): boolean {
  return (
    matchState.phase === Phase.Rally &&
    courtHalfOf(ball.y) === player.team &&
    (ball.y - player.y) * forwardOf(player.team) < -turnToGlassDistance
  );
}

/** Screen side of the racket arm: the right hand is on the left when facing the camera. */
function handOf(facing: Facing): number {
  return facing === Facing.Front ? -1 : 1;
}

function swingProgressOf(player: Player): number {
  return 1 - player.swingRemaining / swingTime;
}

type Hop = { progress: number; shape: { height: number; squash: number; stretch: number } };

/**
 * The player's hop off the floor, if any: the smash jump, an arc over the swing, the split
 * step, a hop as the opponent hits, or the winners' jumps of joy. Progress runs 0..1 from takeoff
 * to landing.
 */
function hopOf(player: Player, afterPoint: Celebration | null): Hop | null {
  if (afterPoint) {
    const { cheer } = hops;
    if (player.team !== afterPoint.winner || afterPoint.elapsed >= celebration.cheerTime) {
      return null;
    }
    return { progress: (afterPoint.elapsed % cheer.duration) / cheer.duration, shape: cheer };
  }
  if (player.stompRemaining > 0) {
    return { progress: 1 - player.stompRemaining / stomp.windUp, shape: hops.stomp };
  }
  if (player.swingRemaining > 0) {
    return player.swingStyle === SwingStyle.Smash
      ? { progress: swingProgressOf(player), shape: hops.smash }
      : null;
  }
  const sinceOpponentHit = timeSinceLastHit();
  const { splitStep } = hops;
  if (
    matchState.phase !== Phase.Rally ||
    player.team === rallyState.lastHitTeam ||
    sinceOpponentHit >= splitStep.duration
  ) {
    return null;
  }
  return { progress: sinceOpponentHit / splitStep.duration, shape: splitStep };
}

/** How high the hop lifts the player, sprite units. */
function liftOf(hop: Hop | null): number {
  return hop ? Math.sin(hop.progress * Math.PI) * hop.shape.height : 0;
}

/**
 * Vertical scale of the body in a hop: squashed at the takeoff and the landing, stretched while
 * rising and falling fast, as is at the top.
 */
function bodyStretchOf(hop: Hop | null): number {
  if (!hop) {
    return 1;
  }
  const { progress, shape } = hop;
  const { squashWindow } = hops;
  const fromGround = Math.min(progress, 1 - progress);
  if (fromGround < squashWindow) {
    return 1 - shape.squash * Math.sin((fromGround / squashWindow) * Math.PI);
  }
  return 1 + shape.stretch * Math.abs(Math.cos(progress * Math.PI));
}

/** Where the player is drawn: a ground stroke or a volley at a far ball leans the body toward it. */
function bodyPositionOf(player: Player): { x: number; y: number } {
  const style = player.swingStyle;
  if (player.swingRemaining <= 0 || (style !== SwingStyle.Ground && style !== SwingStyle.Volley)) {
    return player;
  }
  const lean = Math.sin(swingProgressOf(player) * Math.PI);
  return { x: player.x + player.lungeX * lean, y: player.y + player.lungeY * lean };
}

/** How the player is drawn this frame: the sprite, where the feet are, the hop and the stretch. */
export type Figure = {
  sprite: HTMLCanvasElement;
  footX: number;
  footY: number;
  scale: number;
  /** How high the body is off the floor, pixels. */
  lift: number;
  /** Vertical scale of the body; it keeps its volume, so it is 1 / stretchY wide. */
  stretchY: number;
};

/** Frame of the walk cycle while the player moves. */
export function walkFrameOf(player: Player): number {
  return Math.floor(player.walkAnimationElapsed * walkAnimationFps) % walkCycle.frames;
}

/** Computed once a frame: both the shadows and the player are drawn from it. */
export function figureOf(player: Player): Figure {
  const position = bodyPositionOf(player);
  const [screenX, screenY] = projectToScreen(position.x, position.y, 0);
  const depth = limitedDepthScale(player.y, playerScale);
  const scale = Math.round(depth * scaleStep) / scaleStep;
  const afterPoint = celebrationOf();
  const isTurned = isTurnedToGlass(player);
  const facing = facingOf(player, afterPoint, isTurned);
  // Facing the net across the court the player shuffles sideways; otherwise runs.
  const isShuffle = !isSideOn(facing) && Math.abs(player.velocityX) >= Math.abs(player.velocityY);
  const sprite = characterSprite(playerPalettes[player.team][player.indexInTeam], {
    scale,
    walkFrame: player.isMoving ? walkFrameOf(player) : null,
    stride: isShuffle ? Stride.Shuffle : Stride.Run,
    ...bodyPoseOf(player, afterPoint, facing, isTurned),
    facing,
    hand: handOf(facing),
  });
  const hop = hopOf(player, afterPoint);
  return {
    sprite,
    footX: Math.round(screenX),
    footY: Math.round(screenY),
    scale,
    lift: Math.round(liftOf(hop) * scale),
    stretchY: bodyStretchOf(hop),
  };
}

/** Draws the figure's sprite (or its silhouette) with the feet at (0, 0) of the current transform. */
export function drawFigureImage(figure: Figure, image: HTMLCanvasElement): void {
  const stretchX = 1 / figure.stretchY;
  drawingContext.drawImage(
    image,
    -Math.round(spriteGrid.originX * stretchX),
    -figure.lift - Math.round(spriteGrid.originY * figure.stretchY),
    Math.round(image.width * stretchX),
    Math.round(image.height * figure.stretchY),
  );
}

/** color → sprite → its silhouette. */
const silhouettes = new Map<string, WeakMap<HTMLCanvasElement, HTMLCanvasElement>>();

/** The sprite filled with one color (the shadow's by default), cached per sprite and color. */
export function silhouetteOf(
  sprite: HTMLCanvasElement,
  color: string = colors.shadowSolid,
): HTMLCanvasElement {
  let byColor = silhouettes.get(color);
  if (!byColor) {
    byColor = new WeakMap();
    silhouettes.set(color, byColor);
  }
  let silhouette = byColor.get(sprite);
  if (!silhouette) {
    silhouette = createCanvas(sprite.width, sprite.height);
    const context = contextOf(silhouette);
    context.drawImage(sprite, 0, 0);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = color;
    context.fillRect(0, 0, sprite.width, sprite.height);
    byColor.set(sprite, silhouette);
  }
  return silhouette;
}

/**
 * The body's shadow on the floor: the silhouette laid down from the feet, each pixel of height
 * moving it right and down by the sun's offsets. A hop lifts the shadow away from the feet too.
 */
function drawPlayerShadow(figure: Figure, caster: ShadowCaster): void {
  drawingContext.save();
  drawingContext.translate(figure.footX, figure.footY);
  // Up the sprite (negative y) turns into right and down along the floor.
  drawingContext.transform(1, 0, -caster.right, -caster.down, 0, 0);
  drawingContext.globalAlpha = caster.alpha;
  drawFigureImage(figure, silhouetteOf(figure.sprite));
  drawingContext.restore();
}

/** Where on the floor the shadow of a point `height` pixels above `floorPoint` falls. */
function shadowOnFloor(floorPoint: Point, height: number, caster: ShadowCaster): Point {
  return [floorPoint[0] + height * caster.right, floorPoint[1] + height * caster.down];
}

/** Side of the checker tile that dots the net's shadow like its mesh. */
const meshTileSize = 2;
let netShadowPattern: CanvasPattern | null = null;

/** Every other pixel in the shadow color: one fill instead of a pixel at a time. */
function netShadowFill(): CanvasPattern {
  if (!netShadowPattern) {
    const tile = createCanvas(meshTileSize, meshTileSize);
    const context = contextOf(tile);
    context.fillStyle = colors.shadowSolid;
    context.fillRect(0, 0, 1, 1);
    context.fillRect(1, 1, 1, 1);
    netShadowPattern = drawingContext.createPattern(tile, 'repeat');
    if (!netShadowPattern) {
      throw new Error('canvas pattern is not available');
    }
  }
  return netShadowPattern;
}

/** The net's shadow: its mesh dotted on the floor, the tape a solid line. */
function drawNetShadow(caster: ShadowCaster): void {
  const [bottomLeft, bottomRight, topRight, topLeft] = crossCourtWall(netY, netHeight);
  const tapeLeft = shadowOnFloor(bottomLeft, bottomLeft[1] - topLeft[1], caster);
  const tapeRight = shadowOnFloor(bottomRight, bottomRight[1] - topRight[1], caster);
  drawingContext.globalAlpha = caster.alpha;
  fillPolygon([bottomLeft, bottomRight, tapeRight, tapeLeft], netShadowFill());
  drawLine(tapeLeft, tapeRight, colors.shadowSolid);
  drawingContext.globalAlpha = 1;
}

/** The ball's shadow falls as far from the spot under it as the ball is high. */
function drawBallShadow(caster: ShadowCaster, drawn: Ball): void {
  const under = projectToScreen(drawn.x, drawn.y, 0);
  const height = under[1] - projectToScreen(drawn.x, drawn.y, drawn.z)[1];
  const [x, y] = shadowOnFloor(under, height, caster);
  drawingContext.globalAlpha = caster.alpha;
  fillEllipse(x, y, drawn.z > ballShadowHighZ ? 1 : ballShadowRadius, 1, colors.shadowSolid);
  drawingContext.globalAlpha = 1;
}

export function drawPlayer(player: Player, figure: Figure): void {
  const { footX, footY, scale, stretchY } = figure;
  drawingContext.save();
  drawingContext.translate(footX, footY);
  drawFigureImage(figure, figure.sprite);
  const tint = bodyTintOf(player);
  if (tint) {
    drawingContext.globalAlpha = tint.alpha;
    drawFigureImage(figure, silhouetteOf(figure.sprite, tint.color));
  }
  drawingContext.restore();

  const top = footY - figure.lift - Math.round(characterHeight * scale * stretchY);
  drawAbilityBar(player, footX, top);
  if (player.stunRemaining > 0) {
    drawStunStars(footX, top);
  }
  const aboveBar = top - abilityBarSpace;
  if (player.humanNumber > 0) {
    drawHumanMarker(player, footX, aboveBar);
  }
  if (player.isCharging) {
    drawChargeBar(player, footX, aboveBar);
  }
  if (player.shoutRemaining > 0) {
    const markerHeight = player.humanNumber > 0 ? markerGap + playerNumberGap : 0;
    drawShoutBubble(player.shout, footX, aboveBar - markerHeight);
  }
}

/** A frozen body is icy blue; one in a rage pulses red. */
function bodyTintOf(player: Player): { color: string; alpha: number } | null {
  if (player.slowRemaining > 0) {
    return bodyTints.frozen;
  }
  if (player.berserkRemaining > 0) {
    const { color, alpha, pulsesPerSecond } = bodyTints.rage;
    const pulse = (1 + Math.sin(fullTurn * pulsesPerSecond * matchState.time)) / 2;
    return { color, alpha: alpha * pulse };
  }
  return null;
}

/** The mana bar with a tick at what the ability costs, and the ability's icon left of it. */
function drawAbilityBar(player: Player, footX: number, top: number): void {
  const x = Math.round(footX - chargeBarWidth / 2);
  const y = top - abilityBarSpace + 1;
  drawRectangle(x - 1, y - 1, chargeBarWidth + 2, chargeBarFrameHeight, colors.outline);
  const manaWidth = Math.round((chargeBarWidth * player.mana) / manaSpec.max);
  drawRectangle(x, y, manaWidth, 2, colors.manaBar);
  const costX = x + Math.round((chargeBarWidth * abilityCost[player.ability]) / manaSpec.max);
  drawRectangle(costX, y, 1, 2, colors.manaCost);
  // Outlined, bottom-aligned with the bar's frame, a pixel apart.
  const iconBottom = y - 1 + chargeBarFrameHeight;
  drawAbilityIcon(player, x - 2 - 1 - abilityIconSize, iconBottom - 1 - abilityIconSize);
}

/** On cooldown it fills up from the bottom; ready, it blinks; a shot armed blazes. */
function drawAbilityIcon(player: Player, x: number, y: number): void {
  drawRectangle(x - 1, y - 1, abilityIconSize + 2, abilityIconSize + 2, colors.outline);
  const blink = blinkFrame(matchState.time, abilityBlinkFps);
  let color = colors.manaBar;
  if (player.armedShot) {
    color = colors.abilityArmed[blink];
  } else if (isAbilityReady(player)) {
    color = colors.abilityReady[blink];
  }
  const chargedRows = Math.round(abilityIconSize * abilityCharge(player));
  abilityIcons[player.ability].forEach((row, rowIndex) => {
    const rowColor = rowIndex < abilityIconSize - chargedRows ? colors.abilityIconDim : color;
    for (let column = 0; column < row.length; column++) {
      if (row[column] === '#') {
        drawRectangle(x + column, y + rowIndex, 1, 1, rowColor);
      }
    }
  });
}

/** Stars circling over the head. */
function drawStunStars(footX: number, top: number): void {
  const { count, turnsPerSecond, radiusX, radiusY } = effects.stunStars;
  for (let star = 0; star < count; star++) {
    const angle = fullTurn * (matchState.time * turnsPerSecond + star / count);
    const x = Math.round(footX + Math.cos(angle) * radiusX);
    const y = Math.round(top + Math.sin(angle) * radiusY);
    drawCross(x, y, colors.stunStar);
    drawRectangle(x, y, 1, 1, colors.stunStarGlint);
  }
}

/** A speech bubble, outlined, with a 1 pixel wide tail down to (tailX, bottom). */
function drawShoutBubble(text: string, tailX: number, bottom: number): void {
  const { gap, padding } = shoutBubble;
  const width = textWidth(text) + 2 * padding;
  const height = glyphHeight + 2 * padding;
  const x = Math.round(tailX - width / 2);
  const y = bottom - gap - height;
  drawRectangle(x - 1, y - 1, width + 2, height + 2, colors.outline);
  drawRectangle(x, y, width, height, colors.white);
  drawRectangle(tailX - 1, y + height, 1 + 2, gap - 1, colors.outline);
  drawRectangle(tailX, y + height, 1, gap - 2, colors.white);
  drawText(text, tailX, y + padding, colors.outline, 1, Align.Center, false);
}

function drawChargeBar(player: Player, footX: number, top: number): void {
  const fraction = chargeFraction(player);
  const x = Math.round(footX - chargeBarWidth / 2);
  const y = top - markerGap - chargeBarGap;
  drawRectangle(x - 1, y - 1, chargeBarWidth + 2, chargeBarFrameHeight, colors.outline);
  // Under the bar: the power that lands the ball in the court.
  const hint = chargeHintOf(player);
  if (hint) {
    const hintStart = Math.round(chargeBarWidth * hint.min);
    const hintEnd = Math.round(chargeBarWidth * hint.max);
    drawRectangle(x + hintStart, y + 2, Math.max(1, hintEnd - hintStart), 1, colors.chargeHint);
  }
  drawRectangle(
    x,
    y,
    Math.round(chargeBarWidth * fraction),
    2,
    fraction >= 1 ? colors.warning : colors.accent,
  );
}

type PowerRange = ReturnType<typeof chargeHintRange>;
/** The last charge hint of each human and the game time it was computed at. */
const chargeHints = new WeakMap<Player, { time: number; range: PowerRange }>();

function chargeHintOf(player: Player): PowerRange {
  const cached = chargeHints.get(player);
  if (cached && matchState.time - cached.time < chargeHint.refreshInterval) {
    return cached.range;
  }
  const range = chargeHintRange(player);
  chargeHints.set(player, { time: matchState.time, range });
  return range;
}

function drawHumanMarker(player: Player, footX: number, top: number): void {
  const color = colors.humanMarker[player.humanNumber - 1];
  const bob = blinkFrame(matchState.time, markerBobFps);
  drawBitmap(markerSprite, color, footX - 2, top - markerGap + bob);
  if (matchState.mode === GameMode.DoublesTwoHumans) {
    drawText(
      String(player.humanNumber),
      footX,
      top - markerGap - playerNumberGap + bob,
      color,
      1,
      Align.Center,
    );
  }
}

/** The ball, or the decoy flying with it. */
export function drawBall(drawn: Ball = ball): void {
  const [x, y] = projectToScreen(drawn.x, drawn.y, drawn.z);
  const sprite = depthScale(drawn.y) > bigBallDepthScale ? ballSprites.big : ballSprites.small;
  drawSprite(
    sprite,
    ballPalette,
    Math.round(x) - Math.floor(sprite.length / 2),
    Math.round(y) - sprite.length,
  );
}

/** Dashed line on the floor from a human server's ball in the aimed direction. */
function drawServeAim(): void {
  if (matchState.phase !== Phase.Serve || !rallyState.server?.controls) {
    return;
  }
  const plan = servePlan();
  const deltaX = plan.aimX - plan.from.x;
  const deltaY = plan.aimY - plan.from.y;
  const scale = serve.aimLineLength / Math.hypot(deltaX, deltaY);
  drawLine(
    projectToScreen(plan.from.x, plan.from.y, 0),
    projectToScreen(plan.from.x + deltaX * scale, plan.from.y + deltaY * scale, 0),
    colors.serveAim,
    1,
    aimDash,
  );
}

/** Shadows, bounce marks and the landing marker — everything lying on the floor. */
export function drawGroundLayer(figures: readonly Figure[]): void {
  for (const mark of displayState.marks) {
    const [x, y] = projectToScreen(mark.x, mark.y, 0);
    drawRectangle(
      x - bounceMarkHalfWidth,
      y,
      bounceMarkHalfWidth * 2,
      1,
      `rgba(255,255,255,${(mark.life * bounceMarkAlpha).toFixed(2)})`,
    );
  }

  for (const caster of light.shadows) {
    drawNetShadow(caster);
    for (const figure of figures) {
      drawPlayerShadow(figure, caster);
    }
    drawBallShadow(caster, ball);
    if (rallyState.decoy) {
      drawBallShadow(caster, rallyState.decoy);
    }
  }

  drawServeAim();

  if (displayState.landing && blinkFrame(matchState.time, landingBlinkFps) === 0) {
    const [x, y] = projectToScreen(displayState.landing[0], displayState.landing[1], 0);
    for (const [offsetX, offsetY] of [
      [-landingMarkX, -1],
      [landingMarkX, -1],
      [-landingMarkX, 1],
      [landingMarkX, 1],
    ]) {
      drawRectangle(x + offsetX, y + offsetY, 1, 1, colors.landingMark);
    }
  }
}
