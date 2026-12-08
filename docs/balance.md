# Ability balance

Bots of one skill play one-set matches, each with a random ability of every kind (attack, defense,
control) on one mana, as in a real match; headless (`src/game/match/balance.ts`);
`scripts/balance.mjs` spreads them over the cores and prints the win rates.

## Run

```
npm run balance
```

Builds `dist/` first, takes about 10 minutes. Exits with 1 when unbalanced, so it can gate a change.

Only some abilities, much faster — while tuning them: `npm run balance -- shield freeze`. A change
moves the others too, so finish with a full run. The progress line shows the named abilities' rates
so far: stop a run that is clearly off with Ctrl+C. Early rates are noisy, mind the `±`.

Sizes (environment variables; 0 skips a part):

| Variable          | Default | What                                                                |
| ----------------- | ------- | ------------------------------------------------------------------- |
| `SINGLES_MATCHES` | 2400    | singles matches                                                     |
| `DOUBLES_MATCHES` | 1600    | doubles matches                                                     |
| `BASELINE_ROUNDS` | 50      | rounds of each ability against the same loadout without it, singles |

A quick look at one part, e.g. in PowerShell: `$env:DOUBLES_MATCHES='0'; $env:BASELINE_ROUNDS='0'; npm run balance`.
With abilities named, the default is 500 matches of each format for each of them, at most as above.
Only the matches with the ability on one side count for it: about 600 of them give ±4% of noise.

## Read

- **SINGLES / DOUBLES** — each ability's win rate; `STRONG` / `WEAK` past 50% ± 5%. The `±` after
  the rate is its noise (95%): a flag within it of the limit may be luck.
- **SINGLES AGAINST AN EMPTY SLOT** — a hint, not checked: below 50% the ability hurts its own player:
  a mechanic bug, or it takes the mana the other two would use better.

The bot on court half 0 wins ~45% of points without abilities; the runs play both sides, so it
cancels out.

## Tune

All numbers are in `src/config/abilities.ts`.

- **Price**: `abilityCost` and `abilityCooldown`, apart for `singles` and `doubles`. The three
  abilities share the mana, so a dear one also keeps its player from using the other two.
- **Mechanic**: the ability's own numbers (stun time, speed scale, kick speed...) move it much more.
  When one ability is far off in one format only, or hurts its own player, look at how it plays:
  log the point endings of its rallies (`displayState.pointReason`, `rallyState.lastShotAbility`)
  from a throwaway test that calls `playBotSet`.
- **Counters** (rock, paper, scissors): attack (shot abilities, berserk) keeps its player focused
  against control (stomp, freeze, gust), but for a silence, which ends it; control breaks defense (stomp shatters the shield and ends the time
  slow, freeze ends long arms and dash, mana drain takes more while the defense ability is off
  cooldown); a shield saving a shot ability's ball stays up. See `src/game/abilities/abilities.ts`.

The balance is measured with bots: it does not show how an ability plays in human hands.
