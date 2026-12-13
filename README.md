[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/vu4292361-hub/lantern-labyrinth/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/vu4292361-hub/lantern-labyrinth/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# 🏮 LANTERN LABYRINTH — Chart the Dark

A complete original maze game for the make.fun "best maze game" bounty.
Your lantern reveals only a few steps of corridor; your **chart (minimap)
fills in as you explore**. Steal every key, dodge the patrolling wardens,
mind the spike traps, and reach the glowing **EXIT** — through three
depths of growing labyrinth. Every run is **timed and counted**: the HUD
shows time, moves, score, keys, gems and percent charted, and the seed
replays the exact same maze.

## How to play

- **WASD / arrow keys** — walk (hold to keep walking)
- **Mouse click** — click a corridor cell to step that way
- **P** pause · **R** restart (fresh seed) · **M** mute
- 🗝 **Keys** unlock the exit — it stays padlocked (red beacon) until you
  hold them all, then turns green. The beacon and flag are always visible
  through the fog; the route is not.
- ◆ **Gems** +150 · 🗝 key +250 · depth clear +1000 plus a par-time bonus
- ▲ **Spike traps** +3s · **warden touch** +5s (the warden then retreats)
- **Score** = banked points − 5/second − 2/step, so wrong turns cost you.

Depths: 17×13 (1 key, 1 warden) → 23×17 (2 keys, 2 wardens) →
29×21 (3 keys, 3 wardens). Mazes are seeded (recursive backtracker +
braiding for escape loops); `?seed=N` replays a run, `?shot=cover|deep|
locked|complete&seed=N` stages the screenshot scenes by bot play.

## Run it

Static files only, no build step, no network requests, no external
assets/fonts/libraries — pure canvas/DOM, art drawn in code, WebAudio
bleeps synthesised on the spot.

```sh
node main.ts serve        # http://localhost:8080
node main.ts --self-test  # headless verification (solvability, fog, bot clear)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in + dossier.json
```

## Structure

- `game/index.html`, `game/style.css`, `game/main.js` — page shell, HUD, wiring
- `game/src/config.js` — levels, scoring, palette, layout
- `game/src/random.js` — deterministic seeded RNG
- `game/src/maze-gen.js` — maze carving/braiding, BFS, placement of exit/keys/gems/traps/wardens
- `game/src/state.js` — rules: fog reveal, locked exit, hazards, clock, counters, score
- `game/src/render.js` — lantern maze, fog, exit beacon, filling chart/minimap, legend
- `game/src/input.js` — keyboard + mouse intents
- `game/src/audio.js` — WebAudio bleeps, mute
- `game/src/shots.js` — screenshot staging by real bot play
- `game/src/selftest.js` — headless checks behind `--self-test`
- `main.ts` — make.fun hand-in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `serve.ts` — tiny local static server · `vendor/makefun-game.ts` — kit library, unchanged
- `screenshots/` — 4 real renders; `1-cover.jpg` is the cover

MIT licensed (see `LICENSE`).
