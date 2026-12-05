// Ability balance: bots play many matches with dealt abilities; prints each ability's win rate
// and the singles head-to-head table. Run by `npm run balance` (builds first).
// Singles: every ordered pair of abilities (the anthem needs a partner); doubles: four different
// abilities dealt at random. An ability is balanced with a win rate within 50% ± `tolerance`; the
// rock-paper-scissors check wants every ability to beat some ability and lose to some other. Exits
// with 1 if any of them fails. How to read and tune: docs/balance.md.
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const singlesRounds = Number(process.env.SINGLES_ROUNDS ?? 16);
const doublesMatches = Number(process.env.DOUBLES_MATCHES ?? 1400);
/** Rounds of each ability against a bot without one, in singles: does the ability help at all? */
const baselineRounds = Number(process.env.BASELINE_ROUNDS ?? 50);
const tolerance = 0.05;

if (!isMainThread) {
  const { playBotMatch } = await import('../dist/game/balance.js');
  for (const abilities of workerData) {
    parentPort.postMessage({ abilities, winner: playBotMatch(abilities) });
  }
} else {
  const { Ability } = await import('../dist/game/types.js');
  const abilities = Object.values(Ability);
  const singlesAbilities = abilities.filter((ability) => ability !== Ability.Anthem);

  const matches = [];
  for (let round = 0; round < singlesRounds; round++) {
    for (const first of singlesAbilities) {
      for (const second of singlesAbilities) {
        if (first !== second) {
          matches.push([first, second]);
        }
      }
    }
  }
  for (let index = 0; index < doublesMatches; index++) {
    matches.push(shuffled(abilities).slice(0, 4));
  }
  for (let round = 0; round < baselineRounds; round++) {
    for (const ability of singlesAbilities) {
      matches.push([ability, null], [null, ability]);
    }
  }

  const results = await playAll(matches);
  const baseline = results.filter((result) => result.abilities.includes(null));
  const singles = results.filter(
    (result) => result.abilities.length === 2 && !result.abilities.includes(null),
  );
  const doubles = results.filter((result) => result.abilities.length === 4);
  const unbalanced =
    printWinRates('SINGLES', abilities, singles) +
    printWinRates('DOUBLES', abilities, doubles) +
    printHeadToHead(singlesAbilities, singles);
  // Against no ability is a hint only: whether an ability helps its player at all.
  printWinRates('SINGLES AGAINST NO ABILITY', abilities, baseline);
  console.log(unbalanced ? `\nUNBALANCED: ${unbalanced}` : '\nBALANCED');
  process.exitCode = unbalanced ? 1 : 0;
}

function shuffled(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

/** Plays the matches spread over the cores, showing the progress. */
function playAll(matches) {
  const workerCount = availableParallelism();
  const results = [];
  return new Promise((resolve, reject) => {
    let running = workerCount;
    for (let index = 0; index < workerCount; index++) {
      const share = matches.filter((_, matchIndex) => matchIndex % workerCount === index);
      const worker = new Worker(new URL(import.meta.url), { workerData: share });
      worker.on('message', (result) => {
        results.push(result);
        process.stderr.write(`\r${results.length}/${matches.length}`);
      });
      worker.on('error', reject);
      worker.on('exit', () => {
        running--;
        if (running === 0) {
          process.stderr.write('\n');
          resolve(results);
        }
      });
    }
  });
}

/** The team of the player at the index: the first half of the players is team 0. */
function teamAt(result, index) {
  return index < result.abilities.length / 2 ? 0 : 1;
}

/** Prints each ability's win rate; returns how many are out of 50% ± `tolerance`. */
function printWinRates(title, abilities, results) {
  if (results.length === 0) {
    return 0;
  }
  let unbalanced = 0;
  console.log(`\n${title}: ${results.length} matches`);
  for (const ability of abilities) {
    let played = 0;
    let won = 0;
    for (const result of results) {
      const index = result.abilities.indexOf(ability);
      if (index >= 0) {
        played++;
        won += teamAt(result, index) === result.winner ? 1 : 0;
      }
    }
    if (played === 0) {
      continue;
    }
    const rate = won / played;
    const flag = rate > 0.5 + tolerance ? 'STRONG' : rate < 0.5 - tolerance ? 'WEAK' : '';
    console.log(`${ability.padEnd(10)} ${percent(rate)}  (${played})  ${flag}`);
    unbalanced += flag ? 1 : 0;
  }
  return unbalanced;
}

/**
 * Win rate of the row's ability against the column's, and the rock-paper-scissors check; returns
 * how many abilities fail it.
 */
function printHeadToHead(abilities, results) {
  if (results.length === 0) {
    return 0;
  }
  let unbalanced = 0;
  const rate = (first, second) => {
    let played = 0;
    let won = 0;
    for (const result of results) {
      const firstIndex = result.abilities.indexOf(first);
      if (firstIndex >= 0 && result.abilities.includes(second)) {
        played++;
        won += firstIndex === result.winner ? 1 : 0;
      }
    }
    return won / played;
  };
  console.log('\nSINGLES head to head (row beats column)');
  console.log(''.padEnd(10) + abilities.map((ability) => ability.slice(0, 5).padStart(6)).join(''));
  for (const first of abilities) {
    const cells = abilities.map((second) =>
      first === second ? '     -' : percent(rate(first, second)).padStart(6),
    );
    console.log(first.padEnd(10) + cells.join(''));
  }
  console.log('\nRock-paper-scissors: every ability beats one and loses to another');
  for (const first of abilities) {
    const others = abilities.filter((second) => second !== first);
    const beats = others.some((second) => rate(first, second) > 0.5);
    const losesTo = others.some((second) => rate(first, second) < 0.5);
    if (!beats || !losesTo) {
      console.log(`${first}: ${beats ? 'loses to none' : 'beats none'}`);
      unbalanced++;
    }
  }
  return unbalanced;
}

function percent(rate) {
  return `${Math.round(rate * 100)}%`;
}
