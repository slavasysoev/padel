/** A game needs 4 points and a 2-point lead: from 40:40 (deuce) play goes on through advantage. */
export const pointsToWinGame = 4;
export const minPointLead = 2;
export const pointLabels = ['0', '15', '30', '40', 'AD'];
export const deucePoints = pointsToWinGame - 1;
/** At target-all in games the set is decided by a tiebreak: points to win it, with the same lead. */
export const tiebreakPointsToWin = 7;

const shortSetGames = 3;
const longSetGames = 6;

export const setLengths = [shortSetGames, longSetGames];
export const minGameLead = 2;
/** The match is the best of three sets. */
export const setsToWinMatch = 2;
export const servesPerPoint = 2;

/**
 * The point that wins the match plays in slow motion: the game runs at `scale` of its speed for
 * `duration` s of real time.
 */
export const matchPointSlowMotion = { duration: 0.7, scale: 0.3 };

/** A rally longer than this is forcibly ended (safeguard against hangs). */
export const rallyTimeout = 10;

export const timing = {
  pointPause: 1.8,
  secondServePause: 1.4,
  serveInputDelay: 0.3,
  gameOverInputDelay: 0.6,
  demoRestart: 2,
};

/** How long the on-screen banners stay, s. */
export const bannerDuration = { matchStart: 1.6, gameWon: 1.8, setWon: 2.4 };
/** How long a bounce mark takes to fade away, s. */
export const bounceMarkLifetime = 1.4;
/** In training the curtain closes and opens over this, s. */
export const trainingCurtainTime = 0.2;
