// Ability balance: bots play many matches with dealt abilities; prints each ability's win rate
// and the singles head-to-head table. Run by `npm run balance` (builds first).
// Singles: every ordered pair of abilities (the anthem needs a partner); doubles: four different
// abilities dealt at random. An ability is balanced with a win rate within 50% ± `tolerance`; the
// rock-paper-scissors check wants every ability to beat some ability and lose to some other. Exits
// with 1 if any of them fails. `npm run balance -- shield freeze` checks only those abilities.
// How to read and tune: docs/balance.md.
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';

const singlesRounds = Number(process.env.SINGLES_ROUNDS ?? 16);
/** Rounds of each ability against a bot without one, in singles: does the ability help at all? */
const baselineRounds = Number(process.env.BASELINE_ROUNDS ?? 50);
const tolerance = 0.05;

if (!isMainThread) {
  const { playBotSet } = await import('../dist/game/match/balance.js');
  parentPort.on('message', (abilities) => {
    parentPort.postMessage({ abilities, winner: playBotSet(abilities) });
  });
} else {
  const { Ability } = await import('../dist/game/types.js');
  const abilities = Object.values(Ability);
  const singlesAbilities = abilities.filter((ability) => ability !== Ability.Anthem);
  const named = process.argv.slice(2);
  const checked = named.length ? named : abilities;
  for (const ability of checked) {
    if (!abilities.includes(ability)) {
      throw new Error(`Unknown ability ${ability}; known: ${abilities.join(', ')}`);
    }
  }
  const singlesRows = singlesAbilities.filter((ability) => checked.includes(ability));
  // Every dealt four holds a checked ability, so a few abilities need fewer doubles matches.
  const doublesMatches = Number(
    process.env.DOUBLES_MATCHES ?? Math.min(1400, 400 * checked.length),
  );

  const matches = [];
  for (let round = 0; round < singlesRounds; round++) {
    for (const first of singlesAbilities) {
      for (const second of singlesAbilities) {
        if (first !== second && (checked.includes(first) || checked.includes(second))) {
          matches.push([first, second]);
        }
      }
    }
  }
  for (let index = 0; index < doublesMatches; index++) {
    matches.push(dealDoubles(abilities, checked));
  }
  for (let round = 0; round < baselineRounds; round++) {
    for (const ability of singlesRows) {
      matches.push([ability, null], [null, ability]);
    }
  }

  // Shuffled, so the rates of both formats show from the start: a broken run can be stopped early.
  const results = await playAll(shuffled(matches), (played) => interimRates(named, played));
  const { singles, doubles, baseline } = byFormat(results);
  const unbalanced =
    printWinRates('SINGLES', checked, singles) +
    printWinRates('DOUBLES', checked, doubles) +
    printHeadToHead(singlesRows, singlesAbilities, singles);
  // Against no ability is a hint only: whether an ability helps its player at all.
  printWinRates('SINGLES AGAINST NO ABILITY', checked, baseline);
  console.log(unbalanced ? `\nUNBALANCED: ${unbalanced}` : '\nBALANCED');
  process.exitCode = unbalanced ? 1 : 0;
}

/** Four different abilities at random, at least one of them checked. */
function dealDoubles(abilities, checked) {
  for (;;) {
    const dealt = shuffled(abilities).slice(0, 4);
    if (dealt.some((ability) => checked.includes(ability))) {
      return dealt;
    }
  }
}

function shuffled(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

/**
 * Plays the matches over the cores, each worker taking the next one when free; shows the progress,
 * followed by what `describe` tells of the results so far.
 */
function playAll(matches, describe) {
  const results = [];
  let next = 0;
  return new Promise((resolve, reject) => {
    let running = availableParallelism();
    for (let index = 0; index < running; index++) {
      const worker = new Worker(new URL(import.meta.url));
      const giveNext = () => {
        if (next < matches.length) {
          worker.postMessage(matches[next++]);
        } else {
          worker.terminate();
        }
      };
      worker.on('online', giveNext);
      worker.on('message', (result) => {
        results.push(result);
        // \x1b[K clears what is left of a longer line.
        process.stderr.write(`\r${results.length}/${matches.length}${describe(results)}\x1b[K`);
        giveNext();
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

function byFormat(results) {
  const dealt = results.filter((result) => !result.abilities.includes(null));
  return {
    singles: dealt.filter((result) => result.abilities.length === 2),
    doubles: dealt.filter((result) => result.abilities.length === 4),
    baseline: results.filter((result) => result.abilities.includes(null)),
  };
}

/** The abilities' win rates so far, for the progress line. */
function interimRates(abilities, results) {
  const { singles, doubles } = byFormat(results);
  const formats = [
    ['1v1', singles],
    ['2v2', doubles],
  ];
  return abilities
    .map((ability) => {
      const rates = formats.map(([format, played]) => {
        const counts = tally(ability, played);
        return counts.played ? ` ${format} ${rateText(counts)}` : '';
      });
      return `  ${ability}${rates.join('')}`;
    })
    .join('');
}

/** The win rate and its noise: 95% of the runs land this close to the true rate. */
function rateText({ played, won }) {
  return `${percent(won / played)} ±${percent(1 / Math.sqrt(played))}`;
}

/** The team of the player at the index: the first half of the players is team 0. */
function teamAt(result, index) {
  return index < result.abilities.length / 2 ? 0 : 1;
}

/** How many matches the ability played and won in the results. */
function tally(ability, results) {
  let played = 0;
  let won = 0;
  for (const result of results) {
    const index = result.abilities.indexOf(ability);
    if (index >= 0) {
      played++;
      won += teamAt(result, index) === result.winner ? 1 : 0;
    }
  }
  return { played, won };
}

/** Prints each ability's win rate; returns how many are out of 50% ± `tolerance`. */
function printWinRates(title, abilities, results) {
  if (results.length === 0) {
    return 0;
  }
  let unbalanced = 0;
  console.log(`\n${title}: ${results.length} matches`);
  for (const ability of abilities) {
    const { played, won } = tally(ability, results);
    if (played === 0) {
      continue;
    }
    const rate = won / played;
    const flag = rate > 0.5 + tolerance ? 'STRONG' : rate < 0.5 - tolerance ? 'WEAK' : '';
    console.log(`${ability.padEnd(10)} ${rateText({ played, won })}  (${played})  ${flag}`);
    unbalanced += flag ? 1 : 0;
  }
  return unbalanced;
}

/**
 * Win rate of the row's ability against the column's, and the rock-paper-scissors check of the
 * rows; returns how many abilities fail it.
 */
function printHeadToHead(rows, columns, results) {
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
  console.log(''.padEnd(10) + columns.map((ability) => ability.slice(0, 5).padStart(6)).join(''));
  for (const first of rows) {
    const cells = columns.map((second) =>
      first === second ? '     -' : percent(rate(first, second)).padStart(6),
    );
    console.log(first.padEnd(10) + cells.join(''));
  }
  console.log('\nRock-paper-scissors: every ability beats one and loses to another');
  for (const first of rows) {
    const others = columns.filter((second) => second !== first);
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
