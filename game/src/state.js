// Game state and rules: the run, the lantern fog, keys and the locked
// exit, gems, traps, patrolling wardens, the clock and the counters.
// Pure logic — no DOM, no canvas — so the self-test can play it headless.

import { LEVELS, SCORE, PENALTY, STEP_MS, WARDEN_MS, LANTERN_RADIUS } from './config.js';
import { buildLevel, openNeighbours, keyOf, DIRS } from './maze-gen.js';
import { makeRng } from './random.js';

export function createRun(seed) {
  return {
    seed,
    screen: 'title', // title | playing | paused | levelComplete | gameComplete
    levelIndex: 0,
    level: null,
    player: null,      // { x, y, px, py, fromX, fromY, stepT, facing }
    explored: new Set(),
    keysHeld: 0,
    gemsTaken: new Set(),
    trapsSprung: new Set(),
    wardens: [],       // { x, y, px, py, fromX, fromY, stepT, lastDir }
    elapsedMs: 0,      // this level's clock (penalties added in)
    totalMs: 0,        // whole run
    moves: 0,
    totalMoves: 0,
    bumps: 0,
    gemsTotal: 0,
    score: 0,
    message: '',
    messageUntil: 0,
    events: [],        // drained by main.js for sound: 'step','gem','key',...
    levelResults: [],
    wardenTimer: 0,
    rng: makeRng(seed ^ 0x51ab),
  };
}

export function startRun(run) {
  run.levelIndex = 0;
  run.totalMs = 0;
  run.totalMoves = 0;
  run.gemsTotal = 0;
  run.score = 0;
  run.levelResults = [];
  run.rng = makeRng(run.seed ^ 0x51ab);
  loadLevel(run, 0);
  run.screen = 'playing';
  return run;
}

export function loadLevel(run, index) {
  const level = buildLevel(LEVELS[index], run.seed, index);
  run.level = level;
  run.levelIndex = index;
  run.player = {
    x: level.start.x, y: level.start.y,
    px: level.start.x, py: level.start.y,
    fromX: level.start.x, fromY: level.start.y,
    stepT: 1, facing: 1,
  };
  run.explored = new Set();
  run.keysHeld = 0;
  run.gemsTaken = new Set();
  run.trapsSprung = new Set();
  run.wardens = level.wardenStarts.map((c) => ({
    x: c.x, y: c.y, px: c.x, py: c.y, fromX: c.x, fromY: c.y, stepT: 1, lastDir: -1,
  }));
  run.elapsedMs = 0;
  run.moves = 0;
  run.bumps = 0;
  run.wardenTimer = 0;
  revealAround(run, run.player.x, run.player.y);
  say(run, `Level ${index + 1}: ${level.def.name} — find ${level.def.keys} key${level.def.keys > 1 ? 's' : ''}, then reach the glowing EXIT.`);
  return run;
}

export function say(run, text, holdMs = 4200) {
  run.message = text;
  run.messageUntil = performanceNow(run) + holdMs;
}

// The run's own clock, so messages and timers agree in tests and browser.
export function performanceNow(run) {
  return run.totalMs + run.elapsedMs;
}

export function exitUnlocked(run) {
  return run.keysHeld >= run.level.def.keys;
}

// The lantern reveals a disc of cells; the map fills in as you walk.
export function revealAround(run, cx, cy) {
  const { cols, rows } = run.level.maze;
  const r = Math.ceil(LANTERN_RADIUS);
  let newly = 0;
  for (let y = Math.max(0, cy - r); y <= Math.min(rows - 1, cy + r); y++) {
    for (let x = Math.max(0, cx - r); x <= Math.min(cols - 1, cx + r); x++) {
      if (Math.hypot(x - cx, y - cy) > LANTERN_RADIUS) continue;
      const k = keyOf(x, y);
      if (!run.explored.has(k)) { run.explored.add(k); newly++; }
    }
  }
  return newly;
}

export function exploredFraction(run) {
  const { cols, rows } = run.level.maze;
  return run.explored.size / (cols * rows);
}

// Try to step one cell in direction dir (0=N,1=E,2=S,3=W).
// Returns 'moved' | 'bump' | 'locked' | 'won' | 'busy'.
export function tryMove(run, dir) {
  if (run.screen !== 'playing') return 'busy';
  const p = run.player;
  if (p.stepT < 1) return 'busy';
  p.facing = dir;
  const cell = run.level.maze.at(p.x, p.y);
  if (cell.walls[dir]) {
    run.bumps++;
    run.events.push('bump');
    return 'bump';
  }
  const d = DIRS[dir];
  const nx = p.x + d.dx, ny = p.y + d.dy;
  const isExit = nx === run.level.exit.x && ny === run.level.exit.y;
  if (isExit && !exitUnlocked(run)) {
    run.events.push('locked');
    say(run, `EXIT LOCKED — you need ${run.level.def.keys - run.keysHeld} more key${run.level.def.keys - run.keysHeld > 1 ? 's' : ''}. The beacon marks the way out.`);
    return 'locked';
  }
  p.fromX = p.x; p.fromY = p.y;
  p.x = nx; p.y = ny; p.stepT = 0;
  run.moves++;
  run.totalMoves++;
  run.events.push('step');
  revealAround(run, nx, ny);
  collectAt(run, nx, ny);
  if (isExit) { completeLevel(run); return 'won'; }
  checkWardenTouch(run);
  return 'moved';
}

function collectAt(run, x, y) {
  const k = keyOf(x, y);
  const level = run.level;
  if (level.keys.some((c) => c.x === x && c.y === y) &&
      !run.gemsTaken.has('key:' + k)) {
    run.gemsTaken.add('key:' + k);
    run.keysHeld++;
    run.score += SCORE.key;
    run.events.push('key');
    say(run, exitUnlocked(run)
      ? 'All keys found — the EXIT is open. Follow the green beacon!'
      : `Key ${run.keysHeld}/${level.def.keys} — keep charting the dark.`);
  }
  if (level.gems.some((c) => c.x === x && c.y === y) && !run.gemsTaken.has(k)) {
    run.gemsTaken.add(k);
    run.gemsTotal++;
    run.score += SCORE.gem;
    run.events.push('gem');
  }
  if (level.traps.some((c) => c.x === x && c.y === y) && !run.trapsSprung.has(k)) {
    run.trapsSprung.add(k);
    run.elapsedMs += PENALTY.trapSeconds * 1000;
    run.events.push('trap');
    say(run, `Spike trap! +${PENALTY.trapSeconds}s on the clock.`);
  }
}

function checkWardenTouch(run) {
  const p = run.player;
  const warden = run.wardens.find((w) => w.x === p.x && w.y === p.y);
  if (!warden) return;
  run.elapsedMs += PENALTY.wardenSeconds * 1000;
  run.events.push('caught');
  say(run, `A warden caught you! +${PENALTY.wardenSeconds}s on the clock — it drifts off, smug.`);
  // The warden retreats to its patrol start so one touch cannot chain.
  const home = run.level.wardenStarts[run.wardens.indexOf(warden)];
  warden.x = home.x; warden.y = home.y;
  warden.px = home.x; warden.py = home.y;
  warden.fromX = home.x; warden.fromY = home.y; warden.stepT = 1;
}

// Wardens patrol: prefer continuing straight, avoid reversing unless stuck.
export function stepWardens(run) {
  for (const w of run.wardens) {
    const cell = run.level.maze.at(w.x, w.y);
    const options = openNeighbours(run.level.maze, cell)
      .filter(({ cell: n }) => !(n.x === run.level.exit.x && n.y === run.level.exit.y));
    if (!options.length) continue;
    const forward = options.filter((o) => o.dir !== (w.lastDir + 2) % 4);
    const pool = forward.length ? forward : options;
    const straight = pool.find((o) => o.dir === w.lastDir);
    const choice = straight && run.rng.next() < 0.65 ? straight : pool[run.rng.int(pool.length)];
    w.fromX = w.x; w.fromY = w.y;
    w.x = choice.cell.x; w.y = choice.cell.y;
    w.lastDir = choice.dir; w.stepT = 0;
  }
  checkWardenTouch(run);
}

export function completeLevel(run) {
  const seconds = Math.floor(run.elapsedMs / 1000);
  const parBonus = Math.max(0, run.level.def.par - seconds) * SCORE.parBonusPerSecond;
  const levelScore = SCORE.levelClear + parBonus;
  run.score += levelScore;
  run.totalMs += run.elapsedMs;
  run.levelResults.push({
    level: run.levelIndex + 1, seconds, moves: run.moves,
    gems: run.gemsTaken.size, parBonus, levelScore,
  });
  run.events.push('win');
  say(run, run.levelIndex + 1 >= LEVELS.length ? 'Labyrinth charted — every depth cleared!' : 'Depth cleared — descend when ready.');
  run.screen = run.levelIndex + 1 >= LEVELS.length ? 'gameComplete' : 'levelComplete';
}

export function nextLevel(run) {
  if (run.screen !== 'levelComplete') return run;
  loadLevel(run, run.levelIndex + 1);
  run.screen = 'playing';
  return run;
}

// Live score: banked points minus the running tax of time and steps.
export function liveScore(run) {
  const seconds = Math.floor((run.totalMs + (run.screen === 'playing' || run.screen === 'paused' ? run.elapsedMs : 0)) / 1000);
  return Math.max(0, run.score - seconds * SCORE.perSecond - run.totalMoves * SCORE.perMove);
}

export function formatTime(ms) {
  const s = Math.floor(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

// Advance animation + clocks by dtMs (browser frame or test step).
export function tick(run, dtMs) {
  if (run.screen !== 'playing') return run;
  run.elapsedMs += dtMs;
  const p = run.player;
  if (p.stepT < 1) {
    p.stepT = Math.min(1, p.stepT + dtMs / STEP_MS);
    const t = easeOut(p.stepT);
    p.px = p.fromX + (p.x - p.fromX) * t;
    p.py = p.fromY + (p.y - p.fromY) * t;
  } else { p.px = p.x; p.py = p.y; }
  for (const w of run.wardens) {
    if (w.stepT < 1) {
      w.stepT = Math.min(1, w.stepT + dtMs / WARDEN_MS);
      const t = w.stepT;
      w.px = w.fromX + (w.x - w.fromX) * t;
      w.py = w.fromY + (w.y - w.fromY) * t;
    } else { w.px = w.x; w.py = w.y; }
  }
  run.wardenTimer += dtMs;
  while (run.wardenTimer >= WARDEN_MS) {
    run.wardenTimer -= WARDEN_MS;
    stepWardens(run);
    if (run.screen !== 'playing') break;
  }
  return run;
}

function easeOut(t) { return 1 - (1 - t) * (1 - t); }
