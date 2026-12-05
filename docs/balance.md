# Ability balance

Bots of one skill play whole matches with dealt abilities, headless (`src/game/balance.ts`);
`scripts/balance.mjs` spreads them over the cores and prints the win rates.

## Run

```
npm run balance
```

Builds `dist/` first, takes about 5 minutes. Exits with 1 when unbalanced, so it can gate a change.

Sizes (environment variables; 0 skips a part):

| Variable          | Default | What                                                      |
| ----------------- | ------- | --------------------------------------------------------- |
| `SINGLES_ROUNDS`  | 16      | rounds of every ordered pair of abilities, singles        |
| `DOUBLES_MATCHES` | 1400    | doubles matches, four different abilities dealt at random |
| `BASELINE_ROUNDS` | 50      | rounds of each ability against a bot without one, singles |

A quick look at one part, e.g. in PowerShell: `$env:DOUBLES_MATCHES='0'; $env:BASELINE_ROUNDS='0'; npm run balance`.
About 400 matches an ability give ±2.5% of noise; a head-to-head cell (32 matches) ±9%.

## Read

- **SINGLES / DOUBLES** — each ability's win rate; `STRONG` / `WEAK` past 50% ± 5%.
- **SINGLES head to head** — the row's ability against the column's.
- **Rock-paper-scissors** — names an ability that beats none or loses to none.
- **SINGLES AGAINST NO ABILITY** — a hint, not checked: below 50% the ability hurts its own player
  (a mechanic bug, not a price).

The bot on court half 0 wins ~45% of points without abilities; the runs play both sides, so it
cancels out.

## Tune

All numbers are in `src/config/abilities.ts`.

- **Price**: `abilityCost` and `abilityCooldown`, apart for `singles` and `doubles`. A weak lever:
  10–15 mana move a win rate by 1–3%, as mana refills over the pauses between points.
- **Mechanic**: the ability's own numbers (stun time, speed scale, kick speed...) move it much more.
  When one ability is far off in one format only, or hurts its own player, look at how it plays:
  log the point endings of its rallies (`displayState.pointReason`, `rallyState.lastShotAbility`)
  from a throwaway test that calls `playBotMatch`.
- **Counters** (rock, paper, scissors): attack (shot abilities, berserk) keeps its player focused
  against control (stomp, freeze); control breaks defense (stomp shatters the shield and ends the time
  slow, freeze ends long arms and dash, mana drain takes more from a defense ability); a shield saving a
  shot ability's ball stays up. See `src/game/abilities.ts`.

The balance is measured with bots: it does not show how an ability plays in human hands.
