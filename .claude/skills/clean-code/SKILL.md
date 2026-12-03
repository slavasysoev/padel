---
name: clean-code
description: Review the current diff (or named paths, commit or PR) of the padel game for cleanliness - duplication, needlessly reinvented helpers, and deviations from the project conventions that lint cannot catch. Report only. Use after finishing a feature and before committing.
---

# Clean code review

`/code-review` hunts bugs and `/simplify` applies cleanups; this one checks the repo's own conventions and duplication,
and only reports.

## Steps

1. Scope: the uncommitted diff against `HEAD` (including untracked files under `src/`) unless the user names paths, a
   commit or a PR. Read each changed file in full, not only the hunks. Read `CLAUDE.md` and `docs/codestyle.md`; they
   define the rules.
2. Run `npx eslint` on the changed files and `npx tsc -p tsconfig.build.json --noEmit`. What lint and the compiler
   report is not reviewed again; say only how many findings they have. Lint already enforces: naming case, magic numbers
   outside `src/config/`, no `enum` / `switch` / static fields / nested ternaries, `null` instead of `undefined` in
   fields, the `id-denylist` abbreviations, `curly`, type imports, unused variables.
3. Review against these, confirming each finding by reading or searching before reporting it:
   - **Duplication.** For every new function, type, constant or distinctive expression, search `src/` for the same
     logic (Grep on the names, the literals and the shape of the expression). Look in `src/utils/` first (`math.ts`,
     `geometry.ts`, `random.ts`), then `src/game/geometry.ts`, `src/gfx/primitives.ts`, `src/gfx/projection.ts` and
     the sibling files of the module. Also the same logic twice inside the diff, and a tunable number duplicated
     instead of read from `src/config/`.
   - **Reinvention.** A hand-written helper where `src/utils/`, `src/gfx/` or the platform (`Math`, Canvas 2D,
     Web Audio, array methods) already does the job. Do not suggest a new dependency: the game has no runtime ones.
   - **Conventions lint cannot see** (`docs/codestyle.md`, `CLAUDE.md`):
     - shortened names the denylist does not know (`dt`, `p`, `idx`, `vel`, `ctx` for anything but a canvas/audio
       context, ...); `x`, `y`, `z` are allowed only for coordinates;
     - one word per concept: "bot" (not cpu/AI), "court half" for a team's side, "wall side" for left/right wall;
     - time fields end with what they measure: `...Remaining` counts down, `...Elapsed` counts up;
     - naming of new fields, types, functions and files: the name says what the thing is now, not what it was when it
       was written; a field name matches its siblings and the on-screen wording; a word is not overloaded (one name
       meaning two things in the same module); booleans have `is`/`has` prefixes; a file is named after its
       functionality (camelCase) and still fits its content after the change; a rename is applied everywhere
       (identifiers, file names, tests, comments, docs);
     - comments - first of all ask whether the comment is needed at all, before judging its wording or its form; the
       default is no comment, and every one in the diff has to earn its place by the test "would the next Claude spend
       several tool calls finding this out?": delete one that restates the name, the signature or the next line; keep
       and require one for a workaround, a reason behind odd behavior (a tuned physics fudge, a draw-order trick), a
       hidden side effect or contract, an edge case; `//` for constants and fields versus `/** */` for functions; a
       stale comment that still describes the behavior before the change; also re-judge the existing comments of code
       that was moved or split;
     - tunable numbers (speeds, timings, sizes, colors, probabilities) live in `src/config/`; an offset that only makes
       sense next to the drawing code stays in its module;
     - string-literal unions used as enums (`type Phase = 'serve' | 'rally'`) instead of an `as const` object with a
       same-named type, as `GameMode` in `src/game/types.ts`; flag only unions the diff adds or touches;
     - single-letter type parameters;
     - tests: a pure function in `game/` or `utils/` with new non-trivial logic and no `*.test.ts` coverage;
     - new files not `git add`ed;
     - Simplicity First: a one-use abstraction, speculative flexibility or configuration, error handling for an
       impossible case, 200 lines that could be 50;
     - Surgical Changes: a changed line that does not trace to the request, "improved" adjacent code, a leftover orphan
       import or variable the change created.
   - **Placement.** `game/` imports nothing from `gfx/` or `render/` (it may play sounds through `audio/`); `physics.ts` stays pure and does not read
     the global state; `render/` only draws from the state and does not change game state; config values in
     `src/config/`, generic math in `src/utils/`.
   - **Performance traps** in the per-frame path (`update.ts`, `render/`, `gfx/`): allocating objects, arrays or
     closures every frame where a reused value would do; creating canvases, gradients or sprites every frame instead
     of caching them; a pairwise O(n²) loop over crowd or particles; a linear search repeated per entity per frame.
4. Do not edit anything unless the user asks to apply the fixes; then keep each fix surgical and re-run lint, `tsc` and
   `npm test`.

## Report

Findings by severity (must fix, should fix, nit). Each one: a `file:line` link, what is wrong, why (the rule, or the
path of the existing code it duplicates), and the fix in one line. Nothing unverified, no filler praise. If there is
nothing to report, say that.
