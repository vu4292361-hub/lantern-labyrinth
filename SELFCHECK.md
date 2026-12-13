# SELFCHECK — LANTERN LABYRINTH

Built 2026-12-12 in a session started after the bounty opened (20:00
Beijing). Kit downloaded from the official kit URL and unpacked to
`../maze-game-kit/`; `vendor/makefun-game.ts` copied **unchanged** from
the kit starter (sha256 `dc671875…376129`, identical in both places).
All game code is original to this session; no starter/space-game code
was copied (layout precedent only). Not submitted, nothing signed,
no repository created.

## Rule-by-rule

| Rule (kit RULES.txt) | How this entry meets it | Verified |
|---|---|---|
| Complete maze game: visible maze | Canvas maze, walls/corridors charted as explored; fog hides the rest | Screenshots 1–3 |
| Way out marked / worth finding | EXIT door + flag + pulsing beacon visible through fog and on the chart; padlocked red until keys held, green when open | Screenshots 1–4 |
| Map fills as you go | Lantern fog-of-war + "YOUR CHART" minimap revealing only explored cells, % charted in HUD and panel | Screenshots 1–3; self-test fog check |
| Run timed and counted | HUD TIME, MOVES, SCORE, KEYS, GEMS, CHARTED, SEED; score = banked − time − steps | Screenshots 1–4; CDP live test |
| Keyboard + mouse | WASD/arrows (held repeats), click a corridor to step; P/R/M; on-screen buttons | CDP live test |
| Original | Own name, art (canvas-drawn), sounds (synthesised), levels (seeded generation) | — |
| Static, offline, no network | Pure canvas/DOM, no libraries/fonts/assets; every reference is a file under `game/` or `data:,` favicon | CDP: 0 external requests; grep clean |
| `main.ts` hand-in + dossier | Copies `game/`+`screenshots/`, `buildDossier` from vendored kit library, refusal report on `DossierError` | Two runs, byte-identical `dossier.json` (sha256 `372a4ca8…fa639b45a2a`), no refusals |
| Screenshots 3–4, ≤256 KiB, long ≤1280, short ≥480 | 4 JPEGs, 1280×812, 90–108 KiB, first by name is cover | Table below; visually inspected |
| `vendor/makefun-game.ts` unchanged | Byte-identical copy from kit starter | sha256 match |
| OSI license at root | MIT `LICENSE` | — |
| Dossier text ≤160 KiB | 12 source files, 58,449 bytes, shown whole | dossier.json Game block |
| No eval / new Function | None anywhere in `game/` | grep |

## Tests run

- `node main.ts --self-test` — **ALL PASS (13 checks)**: BFS solvability
  start→keys→exit for 18 seed-levels (6 seeds × 3 levels), determinism,
  seed sensitivity, fog chart fills (2%→73% on the key route), timer
  counts, wall bump is not a move, locked exit blocks the bot, bot
  clears all 3 levels (04:04, 723 moves, 14 gems, score 5564), shot
  scenes stage into real gameplay, trap springs and fines time.
- Hand-in twice to separate dirs — identical `dossier.json` bytes.
- Live headless Chromium (CDP): title → Enter → playing; keyboard walk
  (2 moves), mouse click step (3rd move), P pause/resume, R restart
  (new seed, moves reset), M mute; **0 console errors, 0 external
  network requests** (only `game/` files from localhost).

## Screenshots (real renders, seed 42, `?shot=` bot staging)

| File | Size | Shows |
|---|---|---|
| `1-cover.jpg` | 1280×812, 101 KiB | Level 2 mid-run: half-charted maze + fog, locked EXIT beacon, chart 48% filled, HUD 00:33 / 104 moves / score 477 / keys 1/2, warden + gems visible |
| `2-deep.jpg` | 1280×812, 108 KiB | Level 3 Warden Deep: bigger maze, key in sight, traps, chart 50%, HUD 00:43 / 183 moves |
| `3-locked.jpg` | 1280×812, 102 KiB | At the padlocked EXIT with 0/1 keys, key visible across the maze, chart 76%, "EXIT LOCKED" message |
| `4-complete.jpg` | 1280×812, 91 KiB | Game-complete screen: per-depth time/moves, total 04:04, 723 moves, 14 gems, final score 5564 |

## Known limitations (honest)

- Mouse control steps toward the clicked cell (dominant axis); it is
  not click-to-pathfind, by design — route-finding is the game.
- Wardens patrol randomly (no chase AI); a touch costs +5s and the
  warden retreats, so they pressure the clock rather than end runs.
- Explored walls stay charted for the level (no re-fogging); the chart
  is a memory aid, the fog is about the unknown, not forgetting.
- Sound is simple WebAudio bleeps; no music.
- Bot staging times/moves in screenshots are real bot play at 150 ms
  per step, faster than most humans; par times are set for humans.
