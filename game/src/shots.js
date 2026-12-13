// Screenshot staging (?shot=cover|deep|locked|complete&seed=N).
// Each scene is reached by actually playing: a bot walks real corridors
// with tryMove/tick, collecting real keys and gems, so the fog, chart,
// clock and counters in the shot are the game's own, not painted on.

import { createRun, startRun, loadLevel, tryMove, tick, say } from './state.js';
import { keyOf, openNeighbours } from './maze-gen.js';

// Shortest route that does not cross the exit unless the exit is the goal
// (stepping on an unlocked exit ends the level, mid-detour or not).
function routeAvoidingExit(run, start, goal) {
  const exit = run.level.exit;
  const goalIsExit = goal.x === exit.x && goal.y === exit.y;
  const parent = new Map([[keyOf(start.x, start.y), null]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === goal.x && cur.y === goal.y) break;
    for (const { cell: n } of openNeighbours(run.level.maze, cur)) {
      if (!goalIsExit && n.x === exit.x && n.y === exit.y) continue;
      const k = keyOf(n.x, n.y);
      if (parent.has(k)) continue;
      parent.set(k, cur);
      queue.push(n);
    }
  }
  if (!parent.has(keyOf(goal.x, goal.y))) return null;
  const path = [goal];
  let cur = goal;
  while (parent.get(keyOf(cur.x, cur.y))) {
    cur = parent.get(keyOf(cur.x, cur.y));
    path.push(cur);
  }
  return path.reverse();
}

function dirBetween(a, b) {
  if (b.x === a.x + 1) return 1;
  if (b.x === a.x - 1) return 3;
  if (b.y === a.y + 1) return 2;
  return 0;
}

// Walk the shortest open route to a cell, one real step at a time.
export function walkTo(run, goal, maxSteps = 600) {
  let steps = 0;
  while (steps < maxSteps && run.screen === 'playing') {
    if (run.player.x === goal.x && run.player.y === goal.y) break;
    const here = run.level.maze.at(run.player.x, run.player.y);
    const path = routeAvoidingExit(run, here, goal);
    if (!path || path.length < 2) break;
    const result = tryMove(run, dirBetween(path[0], path[1]));
    tick(run, 150);
    if (result === 'locked') break;
    steps++;
  }
  run.events.length = 0;
  return steps;
}

function collectAllKeys(run) {
  for (const k of run.level.keys) {
    if (!run.gemsTaken.has('key:' + keyOf(k.x, k.y))) walkTo(run, k);
  }
}

// Detour to the nearest unclaimed gems, like a player would.
function grabGems(run, count) {
  let grabbed = 0;
  for (const gem of run.level.gems) {
    if (grabbed >= count) break;
    if (run.gemsTaken.has(keyOf(gem.x, gem.y))) continue;
    const before = run.gemsTotal;
    walkTo(run, gem, 220);
    if (run.gemsTotal > before) grabbed++;
  }
}

export function stageShot(name, seed) {
  const run = createRun(seed);
  startRun(run);

  if (name === 'cover') {
    // Mid-run on level 2: one key banked, chart half-filled, exit beacon
    // glowing across the fog, clock and counters running.
    loadLevel(run, 1);
    run.screen = 'playing';
    walkTo(run, run.level.keys[0]);
    walkTo(run, run.level.keys[1], 12); // en route to the second key, not there yet
    say(run, 'One key banked. The chart fills as you walk — follow the EXIT beacon.');
  } else if (name === 'deep') {
    // Level 3, the Warden Deep: bigger maze, wardens on patrol.
    loadLevel(run, 2);
    run.screen = 'playing';
    walkTo(run, run.level.keys[0]);
    walkTo(run, run.level.keys[1], 16);
    say(run, 'The Warden Deep — three keys, three wardens, one way out.');
  } else if (name === 'locked') {
    // Standing at the locked exit with no key: the wrong-turn lesson.
    walkTo(run, run.level.exit);
    say(run, 'EXIT LOCKED — you need 1 more key. The beacon marks the way out.');
  } else if (name === 'complete') {
    // A full honest clear of all three depths by the bot.
    for (let level = 0; level < 3; level++) {
      collectAllKeys(run);
      walkTo(run, run.level.exit);
      if (run.screen === 'levelComplete' && run.levelIndex < 2) {
        loadLevel(run, run.levelIndex + 1);
        run.screen = 'playing';
      }
    }
  } else {
    // Default: a few steps into level 1.
    grabGems(run, 1);
    walkTo(run, run.level.keys[0], 10);
  }
  // Settle animation so the frame is crisp, keep the clock honest.
  tick(run, 200);
  run.events.length = 0;
  return run;
}
