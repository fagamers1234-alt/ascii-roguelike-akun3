# When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/fagamers1234-alt/ascii-roguelike-akun3/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/fagamers1234-alt/ascii-roguelike-akun3/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike in nine seeded regions, built for the
[make.fun](https://make.fun) bounty
[When the Mountain Calls](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).
No libraries, no network — plain static files a desktop browser loads offline.

## The game

One `@` adventurer climbs a mountain pass of nine connected regions. Each seed
gives exactly one quest: recover the Sun Relic from the Sealed Vault, break the
Stone Curse at the old shrine, or drive the Pale Beast out of its den. The
clue on the title screen always tells the truth about where the quest waits.

- **Move:** arrows / WASD / HJKL — one keypress, one turn.
- **Fight:** bump a foe to attack it. A foe answers on its own turn, so a clean
  kill costs nothing; standing next to two foes costs plenty.
- **Wait:** `.` — sometimes the wise move is to let the mountain come to you.
- **Heal:** `H` uses Herbs (+8 HP). **Quest:** `U` beside the quest tile.
  **Pause:** `P`.
- **Gear opens the way:** Rope crosses the chasm at the River Crossing, Torch
  lights the Dark Hollow, Warm Cloak endures the Cold Peak, Iron Key opens the
  Sealed Vault, Dagger adds +2 attack.
- **The pass changes:** come back through a region you already crossed and
  rockfall has blocked the old trail, a new foe has moved in, and a shortcut
  has cracked open somewhere else.
- **Death ends the run** with its outcome shown; finishing the quest means
  coming back down to the trailhead at region 1.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser. `?seed=7` picks a
seed; `?shot=start|play|return|end` stages a screenshot scene (see below).

## Screenshots

`screenshots/` holds four frames of one real seed-7 run, played forward by
the autopilot in `game/src/shots.js` (BFS toward the goal, attack what stands
adjacent — the same rules a human plays by):

1. `1-cover.jpg` — title screen: seed, region, quest, clue, gear panel.
2. `2-encounter.jpg` — an ordinary encounter with a real choice: fight the
   wolf beside you or step away.
3. `3-return.jpg` — the changed pass on the way back: quest done, region 7
   re-entered, rockfall in the log.
4. `4-end.jpg` — the run's end: slain in region 2, outcome shown.

Retake them with `node shots.mjs` (headless Chrome via CDP, serves `game/`
with `serve.ts`).

## Files

```
main.ts            hands game/ + screenshots/ in, writes /output/dossier.json
serve.ts           static server for local play
game/
  index.html       the page (canvas + HUD panel + log)
  src/
    config.js      every tuning number and colour
    random.js      seeded RNG (mulberry32)
    world.js       generation, rules, combat, gear gating, backtrack change
    render.js      canvas ASCII map, HUD, title/paused/game-over screens
    input.js       keyboard turns
    shots.js       screenshot autopilot (start / play / return / end)
    main.js        bootstrap, ?seed= / ?shot= handling
screenshots/       1-cover, 2-encounter, 3-return, 4-end
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
(the summary the judge reads, built by the vendored `vendor/makefun-game.ts`).

An original ASCII roguelike by Akun 3 — no external art, all glyphs drawn in
code. Credits: make.fun
