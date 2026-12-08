// Ability balance: bots play many matches, each with an ability of every kind dealt at random, as in
// a real match; prints each ability's win rate. Run by `npm run balance` (builds first).
// An ability is balanced with a win rate within 50% ± `tolerance`; exits with 1 if any is not.
// `npm run balance -- shield freeze` checks only those abilities.
// How to read and tune: docs/balance.md.
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';

/** Rounds of each ability against the same loadout without it, in singles: does it help at all? */
const baselineRounds = Number(process.env.BASELINE_ROUNDS ?? 50);
const tolerance = 0.05;

if (!isMainThread) {
  const { playBotSet } = await import('../dist/game/match/balance.js');
  parentPort.on('message', (match) => {
    parentPort.postMessage({ ...match, winner: playBotSet(match.abilities) });
  });
} else {
  const { Ability } = await import('../dist/game/types.js');
  const { abilityKinds, isOfKind, randomLoadout } =
    await import('../dist/game/abilities/loadout.js');
  const abilities = abilityKinds.flatMap((kind) =>
    Object.values(Ability).filter((ability) => isOfKind(ability, kind)),
  );
  const named = process.argv.slice(2);
  const checked = named.length ? named : abilities;
  for (const ability of checked) {
    if (!abilities.includes(ability)) {
      throw new Error(`Unknown ability ${ability}; known: ${abilities.join(', ')}`);
    }
  }
  // The anthem needs a partner.
  const singlesChecked = checked.filter((ability) => ability !== Ability.Anthem);
  // Every match tells of a checked ability, so a few abilities need fewer matches.
  const matchesOf = (count, most) => Number(count ?? Math.min(most, 500 * checked.length));
  const singlesMatches = singlesChecked.length ? matchesOf(process.env.SINGLES_MATCHES, 2400) : 0;
  const doublesMatches = matchesOf(process.env.DOUBLES_MATCHES, 1600);

  /** Random abilities of every kind for each player, a checked one on one side only. */
  const deal = (playerCount) => {
    for (;;) {
      const dealt = Array.from({ length: playerCount }, () =>
        Object.values(randomLoadout(playerCount > 2)),
      );
      if (checked.some((ability) => teamWith(ability, dealt) !== null)) {
        return dealt;
      }
    }
  };

  const matches = [];
  for (let index = 0; index < singlesMatches; index++) {
    matches.push({ format: 'singles', abilities: deal(2) });
  }
  for (let index = 0; index < doublesMatches; index++) {
    matches.push({ format: 'doubles', abilities: deal(4) });
  }
  for (let round = 0; round < baselineRounds; round++) {
    for (const ability of singlesChecked) {
      const others = Object.values(randomLoadout(false)).filter(
        (other) => !abilityKinds.some((kind) => isOfKind(other, kind) && isOfKind(ability, kind)),
      );
      const full = [...others, ability];
      matches.push({ format: 'baseline', abilities: [full, others] });
      matches.push({ format: 'baseline', abilities: [others, full] });
    }
  }

  // Shuffled, so the rates of both formats show from the start: a broken run can be stopped early.
  const results = await playAll(shuffled(matches), (played) => interimRates(named, played));
  const unbalanced =
    printWinRates('SINGLES', checked, ofFormat('singles', results)) +
    printWinRates('DOUBLES', checked, ofFormat('doubles', results));
  // Against an empty slot is a hint only: whether an ability helps its player at all.
  printWinRates('SINGLES AGAINST AN EMPTY SLOT', checked, ofFormat('baseline', results));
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

function ofFormat(format, results) {
  return results.filter((result) => result.format === format);
}

/** The abilities' win rates so far, for the progress line. */
function interimRates(abilities, results) {
  const formats = [
    ['1v1', ofFormat('singles', results)],
    ['2v2', ofFormat('doubles', results)],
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

/**
 * The only team that has the ability; null — both do or neither: the match tells nothing of it. The
 * first half of the players is team 0.
 */
function teamWith(ability, dealt) {
  const half = dealt.length / 2;
  const isInFirst = dealt.slice(0, half).some((abilities) => abilities.includes(ability));
  const isInSecond = dealt.slice(half).some((abilities) => abilities.includes(ability));
  if (isInFirst === isInSecond) {
    return null;
  }
  return isInFirst ? 0 : 1;
}

/** How many matches the ability played on one side only, and won, in the results. */
function tally(ability, results) {
  let played = 0;
  let won = 0;
  for (const { abilities, winner } of results) {
    const team = teamWith(ability, abilities);
    if (team !== null) {
      played++;
      won += team === winner ? 1 : 0;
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

function percent(rate) {
  return `${Math.round(rate * 100)}%`;
}
