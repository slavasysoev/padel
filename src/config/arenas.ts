// The arenas a match can be played in; the venue's look is in render/themes.

export const Arena = {
  Club: 'club',
  City: 'city',
  Station: 'station',
} as const;
export type Arena = (typeof Arena)[keyof typeof Arena];

/** How strong the arena's gravity is, times the Earth's: on the station the ball floats. */
export const arenaGravity: Record<Arena, number> = {
  club: 1,
  city: 1,
  station: 0.6,
};

/** What the menu offers: null — an arena picked at random for each match. */
export const arenaChoices: readonly (Arena | null)[] = [null, ...Object.values(Arena)];
