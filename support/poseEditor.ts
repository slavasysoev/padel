// The pose editor: every animation of the bodies, played; a pose picked from one is edited by
// dragging its hands and racket, or by its numbers, and saved into the source by the dev server.
import { castTime, stomp } from '../src/config/abilities.js';
import { playerPalettes, type CharacterPalette } from '../src/config/palettes.js';
import { hops } from '../src/config/render.js';
import { Reaction } from '../src/game/players/reactions.js';
import { isOverheadStyle, isServeStyle } from '../src/game/shots/shots.js';
import { Ability, SwingStyle } from '../src/game/types.js';
import { Fall, upright } from '../src/gfx/character/fall.js';
import { poses } from '../src/gfx/character/poses.js';
import { skeletonOf } from '../src/gfx/character/skeleton.js';
import { characterSprite } from '../src/gfx/character/sprite.js';
import {
  FreeArm,
  headingSteps,
  Mood,
  playerAppearance,
  quarterTurn,
  spriteGrid,
  Stance,
  strideCycle,
  Stride,
  SwingPose,
  type CharacterPose,
  type Tumble,
} from '../src/gfx/character/types.js';
import {
  add,
  headingAngle,
  normalized,
  point,
  scaled,
  subtract,
  type Vector,
} from '../src/gfx/character/vector.js';
import { View } from '../src/gfx/character/view.js';
import { castPoses, casts, stompWindUp } from '../src/render/players/castPoses.js';
import { gestures } from '../src/render/players/gestures.js';
import { wrapHeading } from '../src/render/players/heading.js';
import { liftOf } from '../src/render/players/playerMotion.js';
import { gestureBlendOf } from '../src/render/players/reactions.js';
import { strokeKeysOf } from '../src/render/players/strokes.js';
import { clamp, fullTurn, millisecondsPerSecond } from '../src/utils/math.js';
import { savePosesPath } from './savePosesPath.js';

// ——— Animations ———

/** A moment of an animation: what it changes of the base pose, and how high the body hops, pixels. */
type Frame = Partial<CharacterPose> & { hop?: number };

const Topic = { Motion: 'motion', Fall: 'fall' } as const;
type Topic = (typeof Topic)[keyof typeof Topic];

type Animation = {
  name: string;
  frameAt: (time: number) => Frame;
  /** The hand poses it goes through, to edit. */
  keysOf: () => SwingPose[];
  reaction?: Reaction;
  ability?: Ability;
  /** The settings it shows best: opened beside it. */
  topic?: Topic;
};

type Section = { title: string; animations: Animation[] };

const halfTurn = headingSteps / 2;
const eighthTurn = quarterTurn / 2;
const facingCamera = halfTurn;

const basePose: CharacterPose = {
  scale: 1,
  heading: facingCamera,
  strideFrame: null,
  stride: Stride.Walk,
  stepHeading: 0,
  swing: SwingPose.Carry,
  swingTo: SwingPose.Carry,
  swingBlend: 0,
  stance: Stance.Crouch,
  lean: 0,
  freeArm: FreeArm.Hang,
  mood: Mood.Neutral,
};

/** Blends are drawn in steps, so that the sprites repeat and stay cached. */
const blendSteps = 8;
const stepped = (fraction: number): number => Math.round(fraction * blendSteps) / blendSteps;
const strokePeriod = 1.6;
/** A stroke goes through its keys in this share of its period, then holds the last. */
const strokeShare = 0.8;
const walkRate = 1.6;
const runRate = 2.4;
const gesturePeriod = 1.8;
/** A cast plays over `castTime`, then the body stands ready for the rest of this. */
const castPeriod = 1.5;
const fallTime = 0.6;
const fallPeriod = 2;
/** Running in a circle, the body turns this many headings a second. */
const circleRate = 4;

/** The racket through `keys` evenly, then a pause. */
function through(keys: SwingPose[]): (time: number) => Frame {
  return (time) => {
    const phase = (time % strokePeriod) / strokePeriod;
    if (phase >= strokeShare) {
      const last = keys[keys.length - 1];
      return { swing: last, swingTo: last, swingBlend: 0 };
    }
    const position = (phase / strokeShare) * (keys.length - 1);
    const index = Math.floor(position);
    return { swing: keys[index], swingTo: keys[index + 1], swingBlend: stepped(position - index) };
  };
}

function strideFrameAt(time: number, rate: number): number {
  return Math.floor(time * rate * strideCycle.frames) % strideCycle.frames;
}

function still(name: string, swing: SwingPose, frame: Frame = {}): Animation {
  return {
    name,
    frameAt: () => ({ stance: Stance.Stand, swing, swingTo: swing, ...frame }),
    keysOf: () => [swing],
  };
}

const swingStyleNames: Record<SwingStyle, string> = {
  ground: 'С отскока',
  volley: 'Воллей',
  serve: 'Подача',
  serveSlice: 'Резаная подача',
  serveKick: 'Кручёная подача',
  bandeja: 'Бандеха',
  vibora: 'Вибора',
  smash: 'Смэш',
  rulo: 'Руло',
  lob: 'Свеча',
  dejada: 'Дехада',
  contrapared: 'Контрапаред',
  slice: 'Срез',
  chiquita: 'Чикита',
  bajada: 'Бахада',
  porCuatro: 'Por 4',
  gancho: 'Ганчо',
};

function stroke(name: string, keys: SwingPose[], stance: Stance): Animation {
  const ready = keys[0] === SwingPose.Rest ? SwingPose.Rest : SwingPose.Carry;
  const run = through([ready, ...keys.filter((key) => key !== ready), ready]);
  return {
    name,
    frameAt: (time) => ({ ...run(time), stance }),
    keysOf: () => keys,
  };
}

/** Every stroke the game plays, each once: some styles share their keys. The stance shown is the editor's own choice. */
function strokeAnimations(): Animation[] {
  const seen = new Set<string>();
  const animations: Animation[] = [];
  for (const style of Object.values(SwingStyle)) {
    const isUpright = isOverheadStyle(style) || isServeStyle(style);
    const stance = isUpright ? Stance.Stand : Stance.Crouch;
    for (const isBackhand of [false, true]) {
      const keys = strokeKeysOf(style, isBackhand, 0).map(({ swing }) => swing);
      if (isServeStyle(style)) {
        keys.unshift(SwingPose.Rest);
      }
      const id = `${keys.join()}|${stance}`;
      if (seen.has(id)) {
        continue;
      }
      seen.add(id);
      const side = isBackhand ? 'бэкхенд' : 'форхенд';
      animations.push(stroke(`${swingStyleNames[style]}: ${side}`, keys, stance));
    }
  }
  const ground = [SwingPose.Back, SwingPose.Hit, SwingPose.Follow];
  const tweener = [SwingPose.TweenerBack, SwingPose.TweenerHit, SwingPose.TweenerFollow];
  animations.push(
    stroke('Между ног', tweener, Stance.Crouch),
    stroke('Форхенд: выпад', ground, Stance.Lunge),
    stroke('Низкий мяч: присед', ground, Stance.DeepCrouch),
    stroke('Низкий мяч: выпад', ground, Stance.DeepLunge),
  );
  return animations;
}

/** How high the cheer hop lifts the body `elapsed` s in, pixels. */
function hopAt(elapsed: number): number {
  const { duration, height } = hops.cheer;
  return Math.abs(Math.sin((elapsed / duration) * Math.PI)) * height;
}

/** Shows a gesture as the game does: its heading, hops and lying are read in render/players/playerMotion.ts and playerFall.ts. */
function gestureAnimation(reaction: Reaction): Animation {
  return {
    name: reaction,
    reaction,
    keysOf: () => [...new Set([gestures[reaction].swing, gestures[reaction].swingTo])],
    frameAt: (time) => {
      const gesture = gestures[reaction];
      const elapsed = time % gesturePeriod;
      const frame: Frame = {
        swing: gesture.swing,
        swingTo: gesture.swingTo,
        swingBlend: stepped(gestureBlendOf(gesture, elapsed)),
        stance: gesture.stance,
        freeArm: gesture.freeArm,
        lean: gesture.lean,
        hop: gesture.hasHops ? hopAt(elapsed) : 0,
      };
      if (gesture.facesCamera) {
        frame.heading = facingCamera;
      }
      if (gesture.isLying) {
        frame.tumble = {
          ...upright,
          share: clamp(stepped(elapsed / fallTime), 0, 1),
          way: headingSteps - quarterTurn,
        };
      }
      return frame;
    },
  };
}

/** Shows a cast as the game does: render/players/playerPose.ts, and the stomp's hop in playerMotion.ts. */
function castAnimation(ability: Ability): Animation {
  const isStomp = ability === Ability.Stomp;
  const shownOf = (elapsed: number) =>
    isStomp && elapsed < stomp.windUp ? stompWindUp : castPoses[ability];
  return {
    name: ability,
    ability,
    keysOf: () => {
      const shown = isStomp ? [stompWindUp, castPoses[ability]] : [castPoses[ability]];
      return [...new Set(shown.flatMap(({ swing, swingTo }) => [swing, swingTo]))];
    },
    frameAt: (time) => {
      const elapsed = time % castPeriod;
      if (elapsed >= castTime) {
        return {};
      }
      const isHopping = isStomp && elapsed < stomp.windUp;
      return {
        ...shownOf(elapsed),
        swingBlend: stepped(elapsed / castTime),
        hop: isHopping ? liftOf({ progress: elapsed / stomp.windUp, shape: hops.stomp }) : 0,
      };
    },
  };
}

function moving(name: string, frame: Frame, rate = walkRate): Animation {
  return {
    name,
    topic: Topic.Motion,
    keysOf: () => [frame.swing ?? SwingPose.Carry],
    frameAt: (time) => ({ strideFrame: strideFrameAt(time, rate), ...frame }),
  };
}

function falling(name: string, tumble: Partial<Tumble>, swing: SwingPose): Animation {
  return {
    name,
    topic: Topic.Fall,
    keysOf: () => [swing],
    frameAt: (time) => {
      const share = clamp(stepped((time % fallPeriod) / fallTime), 0, 1);
      return {
        swing,
        swingTo: swing,
        stance: Stance.Stand,
        tumble: { ...upright, way: 0, kick: share, brace: share, ...tumble, share },
      };
    },
  };
}

const run: Frame = { stride: Stride.Run };
const sections: Section[] = [
  { title: 'Удары', animations: strokeAnimations() },
  { title: 'Реакции на очко', animations: Object.values(Reaction).map(gestureAnimation) },
  { title: 'Умения', animations: Object.values(Ability).map(castAnimation) },
  {
    title: 'Перемещение',
    animations: [
      moving('Шаг вперёд', {}),
      moving('Бег', run, runRate),
      moving('Бег, разгон', { ...run, lean: 1 }, runRate),
      moving('Бег, торможение', { ...run, lean: -1 }, runRate),
      moving('Приставной вправо', { stepHeading: quarterTurn }),
      moving('Приставной влево', { stepHeading: headingSteps - quarterTurn }),
      moving('Пятится', { stepHeading: halfTurn }),
      moving('Вперёд-вправо', { stepHeading: eighthTurn }),
      moving('Назад-влево', { stepHeading: halfTurn + eighthTurn }),
      moving('Занос', { stride: Stride.Skid, stepHeading: quarterTurn }),
      moving('Бег, рука вверх', { ...run, freeArm: FreeArm.Up }, runRate),
      moving('Шаг, рука в сторону', { freeArm: FreeArm.Aside }),
      moving('Шаг, рука поперёк', { freeArm: FreeArm.Across }),
      {
        ...moving('Бег по кругу', run, runRate),
        frameAt: (time) => ({
          ...run,
          strideFrame: strideFrameAt(time, runRate),
          heading: wrapHeading(Math.floor(time * circleRate)),
        }),
      },
    ],
  },
  {
    title: 'Стойки',
    animations: Object.values(Stance).map((stance) => still(stance, SwingPose.Rest, { stance })),
  },
  {
    title: 'Падения',
    animations: [
      falling('Вперёд, на грудь', {}, SwingPose.Dive),
      falling('Ничком', {}, SwingPose.Prone),
      falling('Назад', { way: halfTurn }, SwingPose.Sprawl),
      falling('На бок', { way: quarterTurn }, SwingPose.Sprawl),
      falling('Ноги на месте', { isGrounded: true, kick: 0 }, SwingPose.Dive),
    ],
  },
  {
    title: 'Лица',
    animations: [
      {
        name: 'Все настроения',
        keysOf: () => [SwingPose.Rest],
        frameAt: (time) => {
          const moods = Object.values(Mood);
          return {
            stance: Stance.Stand,
            swing: SwingPose.Rest,
            swingTo: SwingPose.Rest,
            mood: moods[Math.floor(time) % moods.length],
          };
        },
      },
    ],
  },
  {
    title: 'Все позы рук',
    animations: Object.values(SwingPose).map((swing) => still(swing, swing)),
  },
];
const animations = sections.flatMap(({ animations: list }) => list);

// ——— Editing ———

type Branch = Record<string, unknown>;
const roots = { poses, gestures, casts } as const;
type RootName = keyof typeof roots;
type Change = { root: RootName; path: string[]; before: unknown; after: unknown; madeAt: number };

const undoStack: Change[] = [];
/** Typing into a field makes one change, not one per key. */
const mergeSeconds = 1;
/** Bumped at every change: the sprites drawn before it are stale. */
let version = 0;
let isDirty = false;

function rootOf(name: RootName): Branch {
  return roots[name];
}

function valueAt(root: RootName, path: readonly string[]): unknown {
  let value: unknown = rootOf(root);
  for (const key of path) {
    value = (value as Branch)[key];
  }
  return value;
}

/** Sets the value; undefined removes the field. */
function putValue(root: RootName, path: readonly string[], value: unknown): void {
  const parent = valueAt(root, path.slice(0, -1)) as Branch;
  const key = path[path.length - 1];
  if (value === undefined) {
    delete parent[key];
  } else {
    parent[key] = structuredClone(value);
  }
}

function isSamePath(first: readonly string[], second: readonly string[]): boolean {
  return first.join('/') === second.join('/');
}

function edit(root: RootName, path: string[], value: unknown): void {
  const last = undoStack[undoStack.length - 1] as Change | undefined;
  const now = performance.now();
  if (
    last &&
    last.root === root &&
    isSamePath(last.path, path) &&
    (now - last.madeAt) / millisecondsPerSecond < mergeSeconds
  ) {
    last.after = structuredClone(value);
    last.madeAt = now;
  } else {
    const before = structuredClone(valueAt(root, path));
    undoStack.push({ root, path, before, after: structuredClone(value), madeAt: now });
  }
  putValue(root, path, value);
  changed();
}

function undo(): void {
  const change = undoStack.pop();
  if (!change) {
    return;
  }
  putValue(change.root, change.path, change.before);
  changed();
  buildPanels();
}

function changed(): void {
  version++;
  isDirty = true;
  showStatus('есть несохранённые правки', 'dirty');
}

async function save(): Promise<void> {
  // The server's write reloads the page: nothing must stop it.
  isDirty = false;
  showStatus('сохраняю…', '');
  const response = await fetch(savePosesPath, {
    method: 'POST',
    body: JSON.stringify({ poses, gestures, casts }),
  });
  if (!response.ok) {
    isDirty = true;
    showStatus(`не сохранилось: ${await response.text()}`, 'error');
    return;
  }
  showStatus('сохранено', '');
}

// ——— State, kept over the reload that follows a save ———

const startHeading = 6;
const ui = {
  selected: 0,
  pinned: null as SwingPose | null,
  heading: startHeading,
  team: 0,
  speed: 1,
  isPlaying: true,
};
const uiKey = 'poseEditor';
Object.assign(ui, JSON.parse(sessionStorage.getItem(uiKey) ?? '{}'));
ui.selected = Math.min(ui.selected, animations.length - 1);

function keepUi(): void {
  sessionStorage.setItem(uiKey, JSON.stringify(ui));
}

let playbackElapsed = 0;

// ——— Drawing ———

const zoom = 6;
const stripZoom = 2;
const thumbnailZoom = 2;
const stripHeadings = [0, 2, 4, 6, 8, 10, 12, 14];
const stripColumns = 4;
/** The page's gold: the figure in the strip that the preview shows. */
const stripFrame = '#f2c75c';
const stripFrameWidth = 2;
/** Between two figures, the frame is faint on both. */
const neighborOpacity = 0.4;

/** Each canvas keeps its own palette copy, so that each has its own cache of sprites. */
const palettes = new Map<string, { version: number; palette: CharacterPalette }>();

function paletteFor(slot: string): CharacterPalette {
  const kept = palettes.get(slot);
  if (kept?.version === version) {
    return kept.palette;
  }
  const palette = { ...playerPalettes[ui.team][0] };
  palettes.set(slot, { version, palette });
  return palette;
}

function poseOf(
  animation: Animation,
  at: number,
  isPinnable: boolean,
): { pose: CharacterPose; hop: number } {
  const { hop = 0, ...frame } = animation.frameAt(at);
  const pose: CharacterPose = { ...basePose, heading: ui.heading, ...frame };
  if (isPinnable && ui.pinned) {
    pose.swing = ui.pinned;
    pose.swingTo = ui.pinned;
    pose.swingBlend = 0;
  }
  return { pose, hop };
}

function drawSprite(
  context: CanvasRenderingContext2D,
  slot: string,
  pose: CharacterPose,
  hop: number,
  x: number,
  y: number,
  scale: number,
): void {
  const sprite = characterSprite(paletteFor(slot), playerAppearance, pose);
  context.imageSmoothingEnabled = false;
  context.drawImage(
    sprite,
    x,
    y - hop * scale,
    spriteGrid.width * scale,
    spriteGrid.height * scale,
  );
}

function element<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const preview = element<HTMLCanvasElement>('preview');
preview.width = spriteGrid.width * zoom;
preview.height = spriteGrid.height * zoom;
const previewContext = preview.getContext('2d') as CanvasRenderingContext2D;
const strip = element<HTMLCanvasElement>('strip');
strip.width = spriteGrid.width * stripZoom * stripColumns;
strip.height = spriteGrid.height * stripZoom * (stripHeadings.length / stripColumns);
const stripContext = strip.getContext('2d') as CanvasRenderingContext2D;

// ——— Handles ———

const HandleKind = {
  Hand: 'hand',
  Racket: 'racket',
  Face: 'face',
  FreeHand: 'freeHand',
} as const;
type HandleKind = (typeof HandleKind)[keyof typeof HandleKind];
const handleColors: Record<HandleKind, string> = {
  hand: '#ff4d4d',
  racket: '#ffd75e',
  face: '#5ee7ff',
  freeHand: '#4d7dff',
};
/** Sprite units from the hand to the racket's handle (the head's middle), from it to the face's. */
const racketReach = 6.1;
const faceReach = 4;
const handleRadius = 6;
const hoverScale = 1.5;
const handleOpacity = 0.75;
const grabRadius = 12;
const positionStep = 0.5;
const directionDigits = 100;
const depthStep = 0.5;

type Handle = { kind: HandleKind; spot: { x: number; y: number }; world: Vector };

/** The pinned pose as drawn now: its handles in preview pixels, and how to turn the screen into the body. */
function handlesOf(pose: CharacterPose, hop: number) {
  const fall = new Fall(pose.tumble ?? upright);
  const skeleton = skeletonOf(pose, playerAppearance.girth, fall);
  const view = new View(headingAngle(pose.heading), playerAppearance.girth, fall);
  const toPreview = (vector: Vector) => {
    const { x, y } = view.project(vector);
    return { x: (spriteGrid.originX + x) * zoom, y: (spriteGrid.originY + y - hop) * zoom };
  };
  const hand = skeleton.arms[1].end;
  const racket = add(hand, scaled(skeleton.heldDirection, racketReach));
  const face = add(racket, scaled(skeleton.racketFace, faceReach));
  const freeHand = skeleton.arms[0].end;
  const handles: Handle[] = [
    { kind: HandleKind.Hand, spot: toPreview(hand), world: hand },
    { kind: HandleKind.Racket, spot: toPreview(racket), world: racket },
    { kind: HandleKind.Face, spot: toPreview(face), world: face },
    { kind: HandleKind.FreeHand, spot: toPreview(freeHand), world: freeHand },
  ];
  const angle = headingAngle(pose.heading);
  /** A move on the screen, in preview pixels, as a move in the body's frame, sprite units. */
  const screenToBody = (deltaX: number, deltaY: number): Vector =>
    fall.unrotate(
      point((deltaX / zoom) * Math.cos(angle), -deltaY / zoom, (deltaX / zoom) * Math.sin(angle)),
    );
  /** Toward the camera in the body's frame. */
  const towardCamera = fall.unrotate(point(Math.sin(angle), 0, -Math.cos(angle)));
  return { handles, screenToBody, towardCamera, skeleton, fall };
}

const roundTo = (value: number, step: number): number => Math.round(value / step) * step;
const roundedPosition = (vector: Vector): Vector =>
  point(
    roundTo(vector.x, positionStep),
    roundTo(vector.y, positionStep),
    roundTo(vector.z, positionStep),
  );
const roundedDirection = (vector: Vector): Vector => {
  const unit = normalized(vector);
  const round = (value: number): number => Math.round(value * directionDigits) / directionDigits;
  return point(round(unit.x), round(unit.y), round(unit.z));
};

type Drag = {
  kind: HandleKind;
  key: SwingPose;
  startX: number;
  startY: number;
  start: unknown;
  /** The handle's offset from where its direction starts, in the body's frame, for the racket and the face. */
  reach: Vector;
  screenToBody: (deltaX: number, deltaY: number) => Vector;
};
let drag: Drag | null = null;
let hovered: HandleKind | null = null;

function selectedPose(): { pose: CharacterPose; hop: number } {
  return poseOf(animations[ui.selected], playbackElapsed, true);
}

function fieldOf(kind: HandleKind): 'hand' | 'heldDirection' | 'face' | 'freeHand' {
  const fields = {
    hand: 'hand',
    racket: 'heldDirection',
    face: 'face',
    freeHand: 'freeHand',
  } as const;
  return fields[kind];
}

function grab(event: PointerEvent): void {
  if (!ui.pinned) {
    return;
  }
  const { pose, hop } = selectedPose();
  const { handles, screenToBody, skeleton, fall } = handlesOf(pose, hop);
  const nearest = handleAt(handles, event.offsetX, event.offsetY);
  if (!nearest) {
    return;
  }
  const key = ui.pinned;
  const hands = poses.hands[key];
  let start: unknown = structuredClone(hands[fieldOf(nearest.kind)]);
  if (nearest.kind === HandleKind.FreeHand && !hands.freeHand) {
    // A pose without its own free hand starts from where the free hand rests.
    start = roundedPosition(add(nearest.world, point(0, skeleton.drop, 0)));
  }
  const origin = nearest.kind === HandleKind.Face ? handles[1].world : skeleton.arms[1].end;
  drag = {
    kind: nearest.kind,
    key,
    startX: event.offsetX,
    startY: event.offsetY,
    start,
    reach: fall.unrotate(subtract(nearest.world, origin)),
    screenToBody,
  };
  preview.setPointerCapture(event.pointerId);
}

function handleAt(handles: Handle[], x: number, y: number): Handle | null {
  let nearest: Handle | null = null;
  let nearestDistance = grabRadius;
  for (const handle of handles) {
    const distance = Math.hypot(handle.spot.x - x, handle.spot.y - y);
    if (distance < nearestDistance) {
      nearest = handle;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function dragTo(event: PointerEvent): void {
  if (!drag) {
    const { pose, hop } = selectedPose();
    hovered = null;
    if (ui.pinned) {
      hovered = handleAt(handlesOf(pose, hop).handles, event.offsetX, event.offsetY)?.kind ?? null;
    }
    return;
  }
  const move = drag.screenToBody(event.offsetX - drag.startX, event.offsetY - drag.startY);
  const path = ['hands', drag.key, fieldOf(drag.kind)];
  if (drag.kind === HandleKind.Hand || drag.kind === HandleKind.FreeHand) {
    edit('poses', path, roundedPosition(add(drag.start as Vector, move)));
  } else {
    edit('poses', path, roundedDirection(add(drag.reach, move)));
  }
}

function release(): void {
  if (drag) {
    drag = null;
    buildPanels();
  }
}

/** The wheel over a hand moves it toward the camera or away. */
function pushDepth(event: WheelEvent): void {
  if (!ui.pinned || (hovered !== HandleKind.Hand && hovered !== HandleKind.FreeHand)) {
    return;
  }
  event.preventDefault();
  const { pose, hop } = selectedPose();
  const { towardCamera } = handlesOf(pose, hop);
  const field = fieldOf(hovered);
  const current = poses.hands[ui.pinned][field];
  if (!current) {
    return;
  }
  const step = event.deltaY < 0 ? depthStep : -depthStep;
  edit(
    'poses',
    ['hands', ui.pinned, field],
    roundedPosition(add(current, scaled(towardCamera, step))),
  );
  buildPanels();
}

preview.addEventListener('pointerdown', grab);
preview.addEventListener('pointermove', dragTo);
preview.addEventListener('pointerup', release);
preview.addEventListener('wheel', pushDepth, { passive: false });

// ——— Panels of numbers ———

const choices: Record<string, readonly string[]> = {
  swing: Object.values(SwingPose),
  swingTo: Object.values(SwingPose),
  stance: Object.values(Stance),
  freeArm: Object.values(FreeArm),
};
/** Fields a pose may leave out, and what they start from when added. */
const optionalFields: Record<string, unknown> = {
  freeHand: { x: -7.5, y: 15, z: 1 },
  raise: 0,
};
const fineFields = new Set([
  'heldDirection',
  'face',
  'kneePole',
  'elbowPole',
  'pumpingElbowPole',
  'hipTurnShare',
  'backwardReach',
  'sideways',
  'center',
  'halfLength',
]);
const scrubPixels = 4;
const twistStep = 5;
const fineStep = 0.05;

function stepOf(path: readonly string[]): number {
  const name = path[path.length - 1];
  if (name === 'twist') {
    return twistStep;
  }
  const isShare = path.includes('strides') && name === 'stance';
  return isShare || path.some((key) => fineFields.has(key)) ? fineStep : positionStep;
}

function tag<K extends keyof HTMLElementTagNameMap>(
  name: K,
  text = '',
  className = '',
): HTMLElementTagNameMap[K] {
  const made = document.createElement(name);
  made.textContent = text;
  made.className = className;
  return made;
}

function numberField(root: RootName, path: string[], value: number): HTMLElement {
  const field = tag('label', '', 'field');
  const name = tag('span', path[path.length - 1], 'name');
  const input = tag('input');
  input.type = 'number';
  const step = stepOf(path);
  input.step = String(step);
  input.value = String(value);
  input.addEventListener('input', () => {
    const typed = Number.parseFloat(input.value);
    if (Number.isFinite(typed)) {
      edit(root, path, typed);
    }
  });
  // Dragging the name changes the number.
  name.addEventListener('pointerdown', (event) => {
    const startX = event.clientX;
    const start = valueAt(root, path) as number;
    name.setPointerCapture(event.pointerId);
    const move = (moved: PointerEvent): void => {
      const steps = Math.round((moved.clientX - startX) / scrubPixels);
      const next = Math.round((start + steps * step) * directionDigits) / directionDigits;
      input.value = String(next);
      edit(root, path, next);
    };
    name.addEventListener('pointermove', move);
    name.addEventListener('pointerup', () => name.removeEventListener('pointermove', move), {
      once: true,
    });
  });
  field.append(name, input);
  return field;
}

function choiceField(
  root: RootName,
  path: string[],
  value: string,
  options: readonly string[],
): HTMLElement {
  const field = tag('label', '', 'field');
  const select = tag('select');
  for (const option of options) {
    select.append(new Option(option, option, false, option === value));
  }
  select.addEventListener('change', () => {
    edit(root, path, select.value);
    buildPanels();
  });
  field.append(tag('span', path[path.length - 1], 'name'), select);
  return field;
}

function checkField(root: RootName, path: string[], value: boolean): HTMLElement {
  const field = tag('label', '', 'field');
  const box = tag('input');
  box.type = 'checkbox';
  box.checked = value;
  box.addEventListener('change', () => {
    edit(root, path, box.checked);
  });
  field.append(tag('span', path[path.length - 1], 'name'), box);
  return field;
}

/** Every field of an object, nested ones in their own block. */
function fields(
  root: RootName,
  path: string[],
  object: Branch,
  optional: readonly string[] = [],
): HTMLElement {
  const block = tag('div', '', 'fields');
  for (const [name, value] of Object.entries(object)) {
    const at = [...path, name];
    if (typeof value === 'number') {
      block.append(numberField(root, at, value));
    } else if (typeof value === 'boolean') {
      block.append(checkField(root, at, value));
    } else if (typeof value === 'string') {
      block.append(choiceField(root, at, value, choices[name] ?? [value]));
    } else if (typeof value === 'object' && value !== null) {
      const nested = tag('div', '', 'object');
      const title = tag('div', name, 'name');
      if (name in optionalFields) {
        const remove = tag('button', '×');
        remove.title = 'убрать';
        remove.addEventListener('click', () => {
          edit(root, at, undefined);
          buildPanels();
        });
        title.append(' ', remove);
      }
      nested.append(title, fields(root, at, value as Branch));
      block.append(nested);
    }
  }
  for (const name of optional) {
    if (!(name in object)) {
      const add = tag('button', `+ ${name}`);
      add.addEventListener('click', () => {
        edit(root, [...path, name], optionalFields[name]);
        buildPanels();
      });
      block.append(add);
    }
  }
  return block;
}

const panels = element<HTMLElement>('panels');

function buildPanels(): void {
  const animation = animations[ui.selected];
  panels.replaceChildren(tag('h3', animation.name));

  const chips = tag('div', '', 'chips');
  const play = tag('button', '▶ анимация', ui.pinned ? '' : 'on');
  play.addEventListener('click', () => pin(null));
  chips.append(play);
  for (const key of animation.keysOf()) {
    const chip = tag('button', key, key === ui.pinned ? 'on' : '');
    chip.addEventListener('click', () => pin(key));
    chips.append(chip);
  }
  const any = tag('select');
  any.append(new Option('любая поза…', ''));
  for (const swing of Object.values(SwingPose)) {
    any.append(new Option(swing, swing));
  }
  any.addEventListener('change', () => pin(any.value as SwingPose));
  chips.append(any);
  panels.append(chips);

  if (ui.pinned) {
    panels.append(tag('h3', `Поза рук: ${ui.pinned}`));
    panels.append(fields('poses', ['hands', ui.pinned], poses.hands[ui.pinned], ['freeHand']));
  }
  const { pose } = poseOf(animation, playbackElapsed, true);
  if (pose.stance === Stance.Sit) {
    panels.append(tag('div', 'Сидя: считается из длины ног и motion.sitting.', 'note'));
  } else {
    panels.append(tag('h3', `Стойка: ${pose.stance}`));
    panels.append(fields('poses', ['stances', pose.stance], poses.stances[pose.stance], ['raise']));
  }
  if (animation.reaction) {
    panels.append(tag('h3', `Жест: ${animation.reaction}`));
    panels.append(fields('gestures', [animation.reaction], gestures[animation.reaction]));
  }
  if (animation.ability) {
    if (animation.ability === Ability.Stomp) {
      panels.append(tag('h3', 'Замах топота'));
      panels.append(fields('casts', ['stompWindUp'], stompWindUp));
    }
    panels.append(tag('h3', `Умение: ${animation.ability}`));
    panels.append(fields('casts', ['abilities', animation.ability], castPoses[animation.ability]));
  }
  const groups = [
    { name: 'motion', title: 'Движение', isOpen: animation.topic === Topic.Motion },
    { name: 'fall', title: 'Падение', isOpen: animation.topic === Topic.Fall },
    { name: 'body', title: 'Тело', isOpen: false },
  ] as const;
  for (const { name, title, isOpen } of groups) {
    const details = tag('details');
    details.open = isOpen;
    details.append(tag('summary', title), fields('poses', [name], poses[name]));
    panels.append(details);
  }
}

function pin(key: SwingPose | null): void {
  ui.pinned = key;
  keepUi();
  buildPanels();
}

// ——— Toolbar ———

const status = tag('span');
status.id = 'status';

function showStatus(text: string, className: string): void {
  status.textContent = text;
  status.className = className;
}

function buttonGroup<T>(
  label: string,
  options: readonly { text: string; value: T }[],
  isOn: (value: T) => boolean,
  choose: (value: T) => void,
): HTMLElement {
  const group = tag('span', label, 'group');
  const buttons = options.map(({ text, value }) => {
    const button = tag('button', text);
    button.addEventListener('click', () => {
      choose(value);
      keepUi();
      refresh();
    });
    return { button, value };
  });
  const refresh = (): void => {
    for (const { button, value } of buttons) {
      button.className = isOn(value) ? 'on' : '';
    }
  };
  refresh();
  refreshers.push(refresh);
  group.append(...buttons.map(({ button }) => button));
  return group;
}
const refreshers: (() => void)[] = [];

const toolbar = element<HTMLElement>('toolbar');
const undoButton = tag('button', 'Отменить');
undoButton.addEventListener('click', undo);
const saveButton = tag('button', 'Сохранить');
saveButton.id = 'save';
saveButton.addEventListener('click', () => void save());
toolbar.append(
  buttonGroup(
    '',
    [
      { text: '▶', value: true },
      { text: '⏸', value: false },
    ],
    (isPlaying) => isPlaying === ui.isPlaying,
    (isPlaying) => {
      ui.isPlaying = isPlaying;
    },
  ),
  buttonGroup(
    'Скорость',
    [0.25, 0.5, 1].map((speed) => ({ text: `×${speed}`, value: speed })),
    (speed) => speed === ui.speed,
    (speed) => {
      ui.speed = speed;
    },
  ),
  buttonGroup(
    'Команда',
    [
      { text: 'своя', value: 0 },
      { text: 'соперники', value: 1 },
    ],
    (team) => team === ui.team,
    (team) => {
      ui.team = team;
      version++;
    },
  ),
  status,
  undoButton,
  saveButton,
);

function refreshToolbar(): void {
  for (const refresh of refreshers) {
    refresh();
  }
}

document.addEventListener('keydown', (event) => {
  const isTyping =
    event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement;
  if ((event.ctrlKey || event.metaKey) && event.code === 'KeyZ') {
    event.preventDefault();
    undo();
  } else if ((event.ctrlKey || event.metaKey) && event.code === 'KeyS') {
    event.preventDefault();
    void save();
  } else if (isTyping) {
    return;
  } else if (event.code === 'Space') {
    event.preventDefault();
    ui.isPlaying = !ui.isPlaying;
  } else if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
    const turn = event.code === 'ArrowRight' ? 1 : -1;
    ui.heading = wrapHeading(ui.heading + turn);
  } else {
    return;
  }
  keepUi();
  refreshToolbar();
});

// A figure in the strip turns the preview its way.
strip.addEventListener('click', (event) => {
  const column = Math.floor(event.offsetX / (spriteGrid.width * stripZoom));
  const row = Math.floor(event.offsetY / (spriteGrid.height * stripZoom));
  ui.heading = stripHeadings[row * stripColumns + column] ?? ui.heading;
  keepUi();
});

window.addEventListener('beforeunload', (event) => {
  if (isDirty) {
    event.preventDefault();
  }
});

// ——— Catalog ———

const catalog = element<HTMLElement>('catalog');
const cells: {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  index: number;
  element: HTMLElement;
}[] = [];

function select(index: number): void {
  ui.selected = index;
  ui.pinned = null;
  keepUi();
  for (const cell of cells) {
    cell.element.classList.toggle('selected', cell.index === index);
  }
  buildPanels();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

for (const { title, animations: list } of sections) {
  catalog.append(tag('h2', title));
  const grid = tag('div', '', 'grid');
  for (const animation of list) {
    const index = animations.indexOf(animation);
    const cell = tag('div', '', index === ui.selected ? 'cell selected' : 'cell');
    const canvas = tag('canvas');
    canvas.width = spriteGrid.width * thumbnailZoom;
    canvas.height = spriteGrid.height * thumbnailZoom;
    cell.append(canvas, tag('div', animation.name, 'label'));
    cell.addEventListener('click', () => select(index));
    grid.append(cell);
    cells.push({
      canvas,
      context: canvas.getContext('2d') as CanvasRenderingContext2D,
      index,
      element: cell,
    });
  }
  catalog.append(grid);
}

// ——— The loop ———

/** The catalog is redrawn this many times a second: enough to see it move. */
const catalogRate = 12;
let lastFrame = performance.now();
let lastCatalog = 0;

function animate(now: number): void {
  if (ui.isPlaying) {
    // The first frame may be stamped a little before the page started.
    playbackElapsed += (Math.max(0, now - lastFrame) / millisecondsPerSecond) * ui.speed;
  }
  lastFrame = now;

  const { pose, hop } = selectedPose();
  previewContext.clearRect(0, 0, preview.width, preview.height);
  drawSprite(previewContext, 'preview', pose, hop, 0, 0, zoom);
  if (ui.pinned) {
    for (const { kind, spot } of handlesOf(pose, hop).handles) {
      previewContext.beginPath();
      const radius = kind === hovered ? handleRadius * hoverScale : handleRadius;
      previewContext.arc(spot.x, spot.y, radius, 0, fullTurn);
      previewContext.fillStyle = handleColors[kind];
      previewContext.globalAlpha = handleOpacity;
      previewContext.fill();
      previewContext.globalAlpha = 1;
      previewContext.strokeStyle = '#000';
      previewContext.stroke();
    }
  }

  stripContext.clearRect(0, 0, strip.width, strip.height);
  stripHeadings.forEach((heading, index) => {
    const x = (index % stripColumns) * spriteGrid.width * stripZoom;
    const y = Math.floor(index / stripColumns) * spriteGrid.height * stripZoom;
    drawSprite(stripContext, `strip${index}`, { ...pose, heading }, hop, x, y, stripZoom);
    // The figure facing the preview's way is framed; between two figures, both are, faintly.
    const apart = Math.abs(heading - ui.heading);
    const turn = Math.min(apart, headingSteps - apart);
    if (turn <= 1) {
      stripContext.globalAlpha = turn === 0 ? 1 : neighborOpacity;
      stripContext.strokeStyle = stripFrame;
      stripContext.lineWidth = stripFrameWidth;
      const size = { width: spriteGrid.width * stripZoom, height: spriteGrid.height * stripZoom };
      stripContext.strokeRect(
        x + stripFrameWidth / 2,
        y + stripFrameWidth / 2,
        size.width - stripFrameWidth,
        size.height - stripFrameWidth,
      );
      stripContext.globalAlpha = 1;
    }
  });

  if (now - lastCatalog > millisecondsPerSecond / catalogRate) {
    lastCatalog = now;
    for (const { canvas, context, index } of cells) {
      const shown = poseOf(animations[index], playbackElapsed, false);
      context.clearRect(0, 0, canvas.width, canvas.height);
      drawSprite(context, `cell${index}`, shown.pose, shown.hop, 0, 0, thumbnailZoom);
    }
  }
  requestAnimationFrame(animate);
}

buildPanels();
requestAnimationFrame(animate);
