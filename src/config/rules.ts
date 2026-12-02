/** At 40:40 a "golden point" is played, so a game always ends on the 4th point. */
export const pointsToWinGame = 4;
export const pointLabels = ['0', '15', '30', '40'];
export const goldenPoint = pointsToWinGame - 1;

const shortSetGames = 3;
const longSetGames = 6;

export const setLengths = [shortSetGames, longSetGames];
export const minGameLead = 2;
export const servesPerPoint = 2;

/** A rally longer than this is forcibly ended (safeguard against hangs). */
export const rallyTimeout = 10;

export const timing = {
  pointPause: 1.8,
  secondServePause: 1.4,
  serveInputDelay: 0.3,
  gameOverInputDelay: 0.6,
  demoRestart: 2,
};
