// The music: songs written in Walzer (music-src/), rendered to files by `npm run music`.

/** A file in assets/music/, rendered from music-src/ of the same name. */
export const MusicName = {
  Menu: 'menu',
  MenuLaNotte: 'menuLaNotte',
  SetPoint: 'setPoint',
  MatchPoint: 'matchPoint',
  Victory: 'victory',
  Defeat: 'defeat',
} as const;
export type MusicName = (typeof MusicName)[keyof typeof MusicName];

/** What the game wants to hear: the menu takes its themes in turn, the others name one piece. */
export const MusicCue = {
  Silence: 'silence',
  Menu: 'menu',
  SetPoint: MusicName.SetPoint,
  MatchPoint: MusicName.MatchPoint,
  Victory: MusicName.Victory,
  Defeat: MusicName.Defeat,
} as const;
export type MusicCue = (typeof MusicCue)[keyof typeof MusicCue];

/** In the order they take turns. */
export const menuThemes: readonly MusicName[] = [MusicName.Menu, MusicName.MenuLaNotte];

/** Repeat until the cue changes, and go on where they stopped when it comes back. */
export const loopingMusic: readonly MusicName[] = [MusicName.SetPoint, MusicName.MatchPoint];

/** Written by `npm run music`: run it after changing a song. */
export function musicFile(name: MusicName): string {
  return `assets/music/${name}.aac`;
}

export const musicPlayback = {
  menuVolume: 0.35,
  /** Under the sounds of the match. */
  matchVolume: 0.2,
  /** How fast the volume follows a change, seconds. */
  fadeTime: 0.25,
  /** A faded out piece is stopped after this long, seconds. */
  stopDelay: 1.5,
  /** The rate the files are decoded at. */
  sampleRate: 48000,
  /**
   * Frames of a looping piece's own end before it in its file, and of its start after it: the AAC
   * encoder blurs the edges of a stream. Playing loops between the two.
   */
  loopMargin: 2048,
};
