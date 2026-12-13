// Maze generation: recursive-backtracker carving, then "braiding" knocks
// down a few extra walls so loops exist and a warden can be dodged.
// Placement (exit, keys, gems, traps, wardens) is driven by BFS distances
// from the start, so keys hide in far dead ends and the exit is the
// farthest reachable cell — the route is earned, never handed over.

import { makeRng } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, name: 'north' },
  { dx: 1, dy: 0, name: 'east' },
  { dx: 0, dy: 1, name: 'south' },
  { dx: -1, dy: 0, name: 'west' },
];

export const keyOf = (x, y) => x + ',' + y;

// A cell: { x, y, walls: [N,E,S,W] booleans }.
export function generateMaze(cols, rows, braid, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: [true, true, true, true], seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  // Carve a perfect maze with an explicit stack.
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = [];
    DIRS.forEach((d, i) => {
      const n = at(cur.x + d.dx, cur.y + d.dy);
      if (n && !n.seen) options.push({ n, i });
    });
    if (!options.length) { stack.pop(); continue; }
    const { n, i } = options[rng.int(options.length)];
    cur.walls[i] = false;
    n.walls[(i + 2) % 4] = false;
    n.seen = true;
    stack.push(n);
  }

  // Braid: remove some dead-end walls to create loops (escape routes).
  for (const cell of cells) {
    const open = cell.walls.filter((w) => !w).length;
    if (open !== 1 || rng.next() > braid) continue;
    const closed = DIRS.map((d, i) => ({ d, i })).filter(({ d, i }) => cell.walls[i] && at(cell.x + d.dx, cell.y + d.dy));
    if (!closed.length) continue;
    const { d, i } = closed[rng.int(closed.length)];
    cell.walls[i] = false;
    at(cell.x + d.dx, cell.y + d.dy).walls[(i + 2) % 4] = false;
  }
  for (const cell of cells) delete cell.seen;
  return { cols, rows, cells, at };
}

// Open neighbours of a cell, as { cell, dir } pairs.
export function openNeighbours(maze, cell) {
  const out = [];
  DIRS.forEach((d, i) => {
    if (cell.walls[i]) return;
    const n = maze.at(cell.x + d.dx, cell.y + d.dy);
    if (n) out.push({ cell: n, dir: i });
  });
  return out;
}

// BFS distances (and parents) from a start cell over open corridors.
export function bfsFrom(maze, start) {
  const dist = new Map([[keyOf(start.x, start.y), 0]]);
  const parent = new Map();
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d0 = dist.get(keyOf(cur.x, cur.y));
    for (const { cell: n } of openNeighbours(maze, cur)) {
      const k = keyOf(n.x, n.y);
      if (dist.has(k)) continue;
      dist.set(k, d0 + 1);
      parent.set(k, cur);
      queue.push(n);
    }
  }
  return { dist, parent };
}

// Shortest open path from start to goal (array of cells), or null.
export function findPath(maze, start, goal) {
  const { dist, parent } = bfsFrom(maze, start);
  if (!dist.has(keyOf(goal.x, goal.y))) return null;
  const path = [goal];
  let cur = goal;
  while (!(cur.x === start.x && cur.y === start.y)) {
    cur = parent.get(keyOf(cur.x, cur.y));
    path.push(cur);
  }
  return path.reverse();
}

function deadEnds(maze) {
  return maze.cells.filter((c) => c.walls.filter((w) => !w).length === 1);
}

// Build one level: maze plus everything placed inside it.
export function buildLevel(levelDef, seed, levelIndex) {
  const rng = makeRng(seed * 7919 + levelIndex * 104729 + 17);
  const maze = generateMaze(levelDef.cols, levelDef.rows, levelDef.braid, rng);
  const start = maze.at(0, levelDef.rows - 1);
  const { dist } = bfsFrom(maze, start);
  const byDist = [...maze.cells].sort((a, b) => dist.get(keyOf(b.x, b.y)) - dist.get(keyOf(a.x, a.y)));

  const exit = byDist[0]; // farthest cell from the start: worth finding
  const used = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y)]);
  const claim = (cell) => { used.add(keyOf(cell.x, cell.y)); return cell; };

  // Keys: far dead ends first, spread apart, never on the exit's doorstep.
  const ends = deadEnds(maze)
    .filter((c) => !used.has(keyOf(c.x, c.y)))
    .sort((a, b) => dist.get(keyOf(b.x, b.y)) - dist.get(keyOf(a.x, a.y)));
  const keys = [];
  for (const cell of ends) {
    if (keys.length >= levelDef.keys) break;
    if (keys.some((k) => Math.abs(k.x - cell.x) + Math.abs(k.y - cell.y) < 6)) continue;
    keys.push(claim(cell));
  }
  for (const cell of byDist) { // fallback if dead ends ran out
    if (keys.length >= levelDef.keys) break;
    if (!used.has(keyOf(cell.x, cell.y))) keys.push(claim(cell));
  }

  // Gems: shuffled mid-to-far cells, off the start corner.
  const gemPool = rng.shuffle(maze.cells.filter(
    (c) => !used.has(keyOf(c.x, c.y)) && dist.get(keyOf(c.x, c.y)) >= 4));
  const gems = gemPool.slice(0, levelDef.gems).map(claim);

  // Traps: corridor cells a hurried route is likely to cross.
  const trapPool = rng.shuffle(maze.cells.filter(
    (c) => !used.has(keyOf(c.x, c.y)) && dist.get(keyOf(c.x, c.y)) >= 6 &&
           c.walls.filter((w) => !w).length >= 2));
  const traps = trapPool.slice(0, levelDef.traps).map(claim);

  // Wardens start far from the player, patrolling from there.
  const wardenStarts = [];
  for (const cell of byDist) {
    if (wardenStarts.length >= levelDef.wardens) break;
    if (used.has(keyOf(cell.x, cell.y))) continue;
    if (wardenStarts.some((w) => Math.abs(w.x - cell.x) + Math.abs(w.y - cell.y) < 8)) continue;
    wardenStarts.push(claim(cell));
  }

  return { def: levelDef, maze, start, exit, keys, gems, traps, wardenStarts, distFromStart: dist };
}
