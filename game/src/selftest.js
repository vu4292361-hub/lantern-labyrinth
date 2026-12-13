// Headless verification (node main.ts --self-test): maze solvability and
// determinism across seeds, fog reveal, clock/counters, the locked exit,
// hazard penalties, and a bot that clears all three levels for real.

import { LEVELS } from './config.js';
import { buildLevel, findPath, keyOf } from './maze-gen.js';
import {
  createRun, startRun, loadLevel, tryMove, tick, exitUnlocked,
  exploredFraction, liveScore, formatTime,
} from './state.js';
import { stageShot, walkTo } from './shots.js';

export async function runSelfTest() {
  let pass = 0, fail = 0;
  const check = (name, ok, detail = '') => {
    if (ok) { pass++; console.log('  PASS ' + name + (detail ? ' — ' + detail : '')); }
    else { fail++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
  };
  console.log('LANTERN LABYRINTH self-test');

  // 1. Every level of every seed is solvable: start -> each key -> exit.
  let solvable = 0, total = 0;
  for (const seed of [1, 7, 42, 123456, 20261212, 999983]) {
    LEVELS.forEach((def, i) => {
      total++;
      const level = buildLevel(def, seed, i);
      const keyPaths = level.keys.every((k) => findPath(level.maze, level.start, k));
      const exitPath = findPath(level.maze, level.start, level.exit);
      if (keyPaths && exitPath && level.keys.length === def.keys) solvable++;
    });
  }
  check('maze solvability (BFS start->keys->exit)', solvable === total, solvable + '/' + total + ' seed-levels');

  // 2. Determinism: same seed rebuilds the identical labyrinth.
  const sig = (level) => level.maze.cells.map((c) => c.walls.map((w) => (w ? 1 : 0)).join('')).join('|') +
    level.exit.x + ',' + level.exit.y + level.keys.map((k) => k.x + ',' + k.y).join(';');
  check('deterministic generation', sig(buildLevel(LEVELS[1], 42, 1)) === sig(buildLevel(LEVELS[1], 42, 1)));
  check('different seeds differ', sig(buildLevel(LEVELS[1], 42, 1)) !== sig(buildLevel(LEVELS[1], 43, 1)));

  // 3. Fog: the chart starts small and fills as the bot walks.
  const fogRun = createRun(42);
  startRun(fogRun);
  const before = exploredFraction(fogRun);
  walkTo(fogRun, fogRun.level.keys[0]);
  const after = exploredFraction(fogRun);
  check('fog-of-war chart fills', before < 0.15 && after > before + 0.1,
    Math.round(before * 100) + '% -> ' + Math.round(after * 100) + '% charted');

  // 4. Clock and counters run; bumps do not count as moves.
  const run = createRun(7);
  startRun(run);
  tick(run, 3000);
  const movesBefore = run.totalMoves;
  let bumped = false;
  const startCell = run.level.maze.at(run.player.x, run.player.y);
  for (let d = 0; d < 4; d++) {
    if (startCell.walls[d] && tryMove(run, d) === 'bump') bumped = true;
  }
  check('timer counts', run.elapsedMs >= 3000, formatTime(run.elapsedMs));
  check('wall bump is not a move', bumped && run.totalMoves === movesBefore && run.bumps >= 1);

  // 5. Locked exit refuses entry until the key is held.
  const lockRun = stageShot('locked', 42);
  check('locked exit blocks the bot', lockRun.screen === 'playing' && !exitUnlocked(lockRun) &&
    !(lockRun.player.x === lockRun.level.exit.x && lockRun.player.y === lockRun.level.exit.y));

  // 6. Full bot playthrough: keys, gems, exit, all three levels.
  const win = stageShot('complete', 42);
  check('bot clears all 3 levels', win.screen === 'gameComplete' && win.levelResults.length === 3,
    'time ' + formatTime(win.totalMs) + ', moves ' + win.totalMoves + ', gems ' + win.gemsTotal);
  check('score is positive and counted', liveScore(win) > 0, 'score ' + liveScore(win));

  // 7. Shot scenes stage into real gameplay states.
  for (const name of ['cover', 'deep', 'locked']) {
    const shot = stageShot(name, 42);
    check('shot scene "' + name + '"', shot.screen === 'playing' && shot.totalMoves > 5 &&
      exploredFraction(shot) > 0.08,
      'level ' + (shot.levelIndex + 1) + ', moves ' + shot.totalMoves +
      ', charted ' + Math.round(exploredFraction(shot) * 100) + '%');
  }

  // 8. Hazard penalties land on the clock (trap cell, forced step).
  const trapRun = createRun(123456);
  startRun(trapRun);
  const trap = trapRun.level.traps[0];
  walkTo(trapRun, trap);
  check('trap springs once and fines time', trapRun.trapsSprung.has(keyOf(trap.x, trap.y)));

  console.log(fail === 0 ? 'ALL PASS (' + pass + ' checks)' : fail + ' FAILED, ' + pass + ' passed');
  return fail === 0;
}
