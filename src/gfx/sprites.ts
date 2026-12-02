// Pixel sprites of the players. Letters are palette keys (see config/palettes.ts).

export const bodyWidth = 9;
export const bodyHeight = 11;

export const bodyBack = [
  '...hhh...',
  '..hhhhh..',
  '..hhhhh..',
  '..hhhhh..',
  '...sss...',
  '.ttttttt.',
  'sttttttts',
  'sttttttts',
  's.ttttt.s',
  '..ddddd..',
  '..wwwww..',
];

export const bodyFront = [
  '...hhh...',
  '..hhhhh..',
  '..sksks..',
  '..sssss..',
  '...sss...',
  '.ttttttt.',
  'sttttttts',
  'sttttttts',
  's.ttttt.s',
  '..ddddd..',
  '..wwwww..',
];

/** Leg frames: standing, left step, right step. */
export const legSprites = [
  ['..ss.ss..', '..ss.ss..', '..bb.bb..'],
  ['..ss.ss..', '..ss.bb..', '..bb.....'],
  ['..ss.ss..', '..bb.ss..', '.....bb..'],
];
export const legsHeight = 3;
export const walkAnimationFps = 9;

export const racketUpright = ['.ooo.', 'oyyyo', 'oyoyo', 'oyyyo', '.ooo.', '..g..', '..g..'];
export const racketSideways = ['.ooo...', 'oyyyo..', 'oyoyogg', 'oyyyo..', '.ooo...'];

/** Arrow above the human player. */
export const markerSprite = ['#####', '.###.', '..#..'];
