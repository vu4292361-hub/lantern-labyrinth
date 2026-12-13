// Rendering: the lantern-lit maze, the fog, the glowing exit beacon, and
// the chart panel whose minimap fills in as you explore. All art is drawn
// with canvas paths — no images, no fonts, nothing fetched.

import { MAZE_BOX, SIDE_BOX, MAP_BOX, PALETTE as C, LEVELS } from './config.js';
import { keyOf } from './maze-gen.js';
import { exitUnlocked, exploredFraction, formatTime, liveScore } from './state.js';

// Geometry of the maze on screen for the current level.
export function mazeGeometry(run) {
  const { cols, rows } = run.level.maze;
  const cell = Math.min(MAZE_BOX.w / cols, MAZE_BOX.h / rows);
  return {
    cell,
    ox: MAZE_BOX.x + (MAZE_BOX.w - cell * cols) / 2,
    oy: MAZE_BOX.y + (MAZE_BOX.h - cell * rows) / 2,
    cols, rows,
  };
}

export function drawGame(ctx, run, nowMs) {
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, 1280, 720);
  drawMazePanel(ctx, run);
  drawMaze(ctx, run, nowMs);
  drawSidePanel(ctx, run, nowMs);
}

function panel(ctx, box, fill) {
  ctx.fillStyle = fill;
  roundRect(ctx, box.x - 8, box.y - 8, box.w + 16, box.h + 16, 14);
  ctx.fill();
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawMazePanel(ctx, run) { panel(ctx, MAZE_BOX, '#0e1433'); }

function drawMaze(ctx, run, nowMs) {
  const g = mazeGeometry(run);
  const { maze, exit, keys, gems, traps } = run.level;
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 280);

  // Floors: explored chart-paper blue, unexplored near-black fog.
  for (const cell of maze.cells) {
    const x = g.ox + cell.x * g.cell, y = g.oy + cell.y * g.cell;
    const seen = run.explored.has(keyOf(cell.x, cell.y));
    if (seen) {
      ctx.fillStyle = (cell.x + cell.y) % 2 ? C.exploredFloor : C.floorAlt;
    } else {
      ctx.fillStyle = (cell.x + cell.y) % 2 ? C.fog : C.fogEdge;
    }
    ctx.fillRect(x, y, g.cell + 0.5, g.cell + 0.5);
  }

  // Lantern glow around the player.
  const p = run.player;
  const pcx = g.ox + (p.px + 0.5) * g.cell, pcy = g.oy + (p.py + 0.5) * g.cell;
  const glow = ctx.createRadialGradient(pcx, pcy, g.cell * 0.4, pcx, pcy, g.cell * 3.1);
  glow.addColorStop(0, 'rgba(255,214,90,0.34)');
  glow.addColorStop(1, 'rgba(255,214,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(g.ox, g.oy, g.cell * g.cols, g.cell * g.rows);

  // Exit beacon: a beam of light you can see through the fog — the way
  // out is always marked, but the route to it is not.
  const ex = g.ox + (exit.x + 0.5) * g.cell, ey = g.oy + (exit.y + 0.5) * g.cell;
  const unlocked = exitUnlocked(run);
  const beam = ctx.createRadialGradient(ex, ey, 2, ex, ey, g.cell * (2.2 + pulse * 0.7));
  beam.addColorStop(0, unlocked ? 'rgba(61,255,142,0.55)' : 'rgba(255,93,115,0.45)');
  beam.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(ex - g.cell * 3, ey - g.cell * 3, g.cell * 6, g.cell * 6);

  // Walls only where charted; fog hides the rest of the labyrinth.
  ctx.lineCap = 'round';
  for (const cell of maze.cells) {
    if (!run.explored.has(keyOf(cell.x, cell.y))) continue;
    const x = g.ox + cell.x * g.cell, y = g.oy + cell.y * g.cell;
    ctx.strokeStyle = C.wall;
    ctx.lineWidth = Math.max(3, g.cell * 0.16);
    ctx.beginPath();
    if (cell.walls[0]) { ctx.moveTo(x, y); ctx.lineTo(x + g.cell, y); }
    if (cell.walls[1]) { ctx.moveTo(x + g.cell, y); ctx.lineTo(x + g.cell, y + g.cell); }
    if (cell.walls[2]) { ctx.moveTo(x, y + g.cell); ctx.lineTo(x + g.cell, y + g.cell); }
    if (cell.walls[3]) { ctx.moveTo(x, y); ctx.lineTo(x, y + g.cell); }
    ctx.stroke();
    ctx.strokeStyle = C.wallTop;
    ctx.lineWidth = Math.max(1.2, g.cell * 0.05);
    ctx.beginPath();
    if (cell.walls[0]) { ctx.moveTo(x, y - 1); ctx.lineTo(x + g.cell, y - 1); }
    if (cell.walls[3]) { ctx.moveTo(x - 1, y); ctx.lineTo(x - 1, y + g.cell); }
    ctx.stroke();
  }
  // Maze rim, always visible so the board reads as one place.
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 3;
  ctx.strokeRect(g.ox, g.oy, g.cell * g.cols, g.cell * g.rows);

  // Treasures and hazards appear once charted.
  for (const t of traps) {
    if (!run.explored.has(keyOf(t.x, t.y))) continue;
    drawTrap(ctx, g, t, run.trapsSprung.has(keyOf(t.x, t.y)));
  }
  for (const gem of gems) {
    if (run.gemsTaken.has(keyOf(gem.x, gem.y))) continue;
    if (!run.explored.has(keyOf(gem.x, gem.y))) continue;
    drawGem(ctx, g.ox + (gem.x + 0.5) * g.cell, g.oy + (gem.y + 0.5) * g.cell, g.cell * 0.30, nowMs);
  }
  for (const k of keys) {
    if (run.gemsTaken.has('key:' + keyOf(k.x, k.y))) continue;
    if (!run.explored.has(keyOf(k.x, k.y))) continue;
    drawKey(ctx, g.ox + (k.x + 0.5) * g.cell, g.oy + (k.y + 0.5) * g.cell, g.cell * 0.42, nowMs);
  }

  drawExit(ctx, ex, ey, g.cell, unlocked, pulse);
  for (const w of run.wardens) {
    if (!run.explored.has(keyOf(w.x, w.y))) continue;
    drawWarden(ctx, g.ox + (w.px + 0.5) * g.cell, g.oy + (w.py + 0.5) * g.cell, g.cell * 0.40, nowMs);
  }
  drawPlayer(ctx, pcx, pcy, g.cell * 0.42, p.facing, nowMs);
}

export function drawExit(ctx, cx, cy, cell, unlocked, pulse) {
  const r = cell * 0.46;
  ctx.save();
  ctx.translate(cx, cy);
  // Door arch.
  ctx.fillStyle = unlocked ? '#0d5c33' : '#5c1424';
  roundRect(ctx, -r * 0.72, -r, r * 1.44, r * 2, r * 0.7);
  ctx.fill();
  ctx.strokeStyle = unlocked ? C.exit : C.exitLocked;
  ctx.lineWidth = Math.max(2.5, cell * 0.09);
  ctx.stroke();
  // Flag on a pole above the door.
  ctx.strokeStyle = '#eef1ff';
  ctx.lineWidth = Math.max(2, cell * 0.07);
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, -r * 1.85); ctx.stroke();
  ctx.fillStyle = unlocked ? C.exit : C.exitLocked;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.85);
  ctx.lineTo(r * (1.15 + pulse * 0.25), -r * 1.55);
  ctx.lineTo(0, -r * 1.25);
  ctx.closePath(); ctx.fill();
  // Padlock or open glow.
  if (unlocked) {
    ctx.fillStyle = 'rgba(61,255,142,' + (0.35 + pulse * 0.3) + ')';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = C.key;
    roundRect(ctx, -r * 0.34, -r * 0.1, r * 0.68, r * 0.58, r * 0.12);
    ctx.fill();
    ctx.strokeStyle = C.key;
    ctx.lineWidth = Math.max(2, cell * 0.08);
    ctx.beginPath(); ctx.arc(0, -r * 0.12, r * 0.26, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#5c3a00';
    ctx.beginPath(); ctx.arc(0, r * 0.18, r * 0.11, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // EXIT label, readable at a glance even shrunk.
  ctx.font = 'bold ' + Math.max(13, cell * 0.52) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = unlocked ? C.exit : C.exitLocked;
  ctx.strokeStyle = 'rgba(5,8,24,0.85)';
  ctx.lineWidth = 4;
  const label = unlocked ? 'EXIT' : 'EXIT 🔒';
  const labelX = Math.max(52, Math.min(856, cx));
  ctx.strokeText(label, labelX, cy + cell * 0.95);
  ctx.fillText(label, labelX, cy + cell * 0.95);
}

function drawPlayer(ctx, cx, cy, r, facing, nowMs) {
  const bob = Math.sin(nowMs / 160) * r * 0.06;
  ctx.save();
  ctx.translate(cx, cy + bob);
  // Lantern in front.
  const lx = [0, r * 1.05, 0, -r * 1.05][facing];
  const ly = [-r * 1.05, 0, r * 1.05, 0][facing];
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(lx, ly, r * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = C.playerEdge; ctx.lineWidth = 2; ctx.stroke();
  // Hooded chart-maker: golden cloak, dark face, white scarf.
  ctx.fillStyle = C.player;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = C.playerEdge; ctx.lineWidth = Math.max(2, r * 0.14); ctx.stroke();
  ctx.fillStyle = '#26305e';
  ctx.beginPath(); ctx.arc(0, -r * 0.12, r * 0.58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  const ex = [0, r * 0.16, 0, -r * 0.16][facing];
  ctx.beginPath(); ctx.arc(-r * 0.22 + ex, -r * 0.2, r * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.22 + ex, -r * 0.2, r * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -r * 0.55, r * 0.42, r * 1.1, r * 0.34, r * 0.16); ctx.fill();
  ctx.restore();
}

function drawWarden(ctx, cx, cy, r, nowMs) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(nowMs / 200 + cx) * r * 0.08);
  // Hooded warden: pointed cowl, horn tips, narrow watching eyes.
  ctx.fillStyle = C.warden;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.15);
  ctx.quadraticCurveTo(r * 0.95, -r * 0.55, r * 0.8, r);
  ctx.lineTo(-r * 0.8, r);
  ctx.quadraticCurveTo(-r * 0.95, -r * 0.55, 0, -r * 1.15);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6e0f57'; ctx.lineWidth = Math.max(2, r * 0.13); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, -r * 0.72); ctx.lineTo(-r * 1.05, -r * 1.1); ctx.lineTo(-r * 0.28, -r * 0.95);
  ctx.moveTo(r * 0.55, -r * 0.72); ctx.lineTo(r * 1.05, -r * 1.1); ctx.lineTo(r * 0.28, -r * 0.95);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a0a24';
  ctx.beginPath(); ctx.ellipse(0, -r * 0.18, r * 0.52, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe14d';
  ctx.beginPath(); ctx.ellipse(-r * 0.24, -r * 0.22, r * 0.13, r * 0.07, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(r * 0.24, -r * 0.22, r * 0.13, r * 0.07, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = Math.max(1.6, r * 0.09);
  ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.55); ctx.lineTo(r * 0.3, r * 0.55); ctx.stroke();
  ctx.restore();
}

export function drawKey(ctx, cx, cy, r, nowMs) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(nowMs / 240 + cx * 0.1) * r * 0.12);
  ctx.rotate(-0.6);
  ctx.strokeStyle = C.key;
  ctx.lineWidth = Math.max(3, r * 0.34);
  ctx.beginPath(); ctx.arc(-r * 0.45, 0, r * 0.42, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-r * 0.05, 0); ctx.lineTo(r * 0.95, 0); ctx.stroke();
  ctx.lineWidth = Math.max(2.5, r * 0.28);
  ctx.beginPath(); ctx.moveTo(r * 0.62, 0); ctx.lineTo(r * 0.62, r * 0.45); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(r * 0.95, 0); ctx.lineTo(r * 0.95, r * 0.55); ctx.stroke();
  ctx.restore();
}

export function drawGem(ctx, cx, cy, r, nowMs) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(nowMs / 260 + cy * 0.1) * r * 0.15);
  ctx.fillStyle = C.gem;
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.8, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#0d6e8a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.lineTo(r * 0.38, -r * 0.1); ctx.lineTo(0, r * 0.25); ctx.lineTo(-r * 0.38, -r * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawTrap(ctx, g, t, sprung) {
  const x = g.ox + t.x * g.cell, y = g.oy + t.y * g.cell;
  ctx.fillStyle = sprung ? '#4a2c22' : '#6e2c18';
  ctx.fillRect(x + g.cell * 0.12, y + g.cell * 0.62, g.cell * 0.76, g.cell * 0.26);
  ctx.fillStyle = sprung ? '#8a6a5a' : C.trap;
  for (let i = 0; i < 4; i++) {
    const sx = x + g.cell * (0.2 + i * 0.2);
    ctx.beginPath();
    ctx.moveTo(sx, y + g.cell * 0.66);
    ctx.lineTo(sx + g.cell * 0.08, y + g.cell * (sprung ? 0.5 : 0.28));
    ctx.lineTo(sx + g.cell * 0.16, y + g.cell * 0.66);
    ctx.closePath(); ctx.fill();
  }
}

// Side panel: the chart (minimap) that fills as you go, plus the legend.
function drawSidePanel(ctx, run, nowMs) {
  panel(ctx, SIDE_BOX, C.panel);
  const x = SIDE_BOX.x + 20;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.text;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('🗺  YOUR CHART', x, SIDE_BOX.y + 34);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = C.muted;
  const pct = Math.round(exploredFraction(run) * 100);
  ctx.fillText('Map fills as you explore — ' + pct + '% charted', x, SIDE_BOX.y + 56);
  drawMinimap(ctx, run, nowMs);
  drawLegend(ctx, run, x, MAP_BOX.y + MAP_BOX.h + 34);
}

export function drawMinimap(ctx, run, nowMs) {
  const { cols, rows } = run.level.maze;
  const cell = Math.min(MAP_BOX.w / cols, MAP_BOX.h / rows);
  const ox = MAP_BOX.x + (MAP_BOX.w - cell * cols) / 2;
  const oy = MAP_BOX.y + (MAP_BOX.h - cell * rows) / 2;
  ctx.fillStyle = '#0a0f2c';
  roundRect(ctx, MAP_BOX.x - 6, MAP_BOX.y - 6, MAP_BOX.w + 12, MAP_BOX.h + 12, 10);
  ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2; ctx.stroke();

  for (const c of run.level.maze.cells) {
    if (!run.explored.has(keyOf(c.x, c.y))) continue; // uncharted stays blank
    const x = ox + c.x * cell, y = oy + c.y * cell;
    ctx.fillStyle = '#8fa3e8';
    ctx.fillRect(x, y, cell, cell);
    ctx.strokeStyle = '#1a2350';
    ctx.lineWidth = Math.max(1, cell * 0.22);
    ctx.beginPath();
    if (c.walls[0]) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
    if (c.walls[1]) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
    if (c.walls[2]) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
    if (c.walls[3]) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
    ctx.stroke();
  }
  const dot = (cx, cy, r, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const k of run.level.keys) {
    if (run.gemsTaken.has('key:' + keyOf(k.x, k.y))) continue;
    if (run.explored.has(keyOf(k.x, k.y))) dot(k.x, k.y, Math.max(3, cell * 0.34), C.key);
  }
  for (const w of run.wardens) {
    if (run.explored.has(keyOf(w.x, w.y))) dot(w.x, w.y, Math.max(3, cell * 0.32), C.warden);
  }
  // Exit beacon always on the chart; you are the gold dot.
  const e = run.level.exit;
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 280);
  dot(e.x, e.y, Math.max(4.5, cell * (0.42 + pulse * 0.16)), exitUnlocked(run) ? C.exit : C.exitLocked);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = exitUnlocked(run) ? C.exit : C.exitLocked;
  ctx.fillText('EXIT', ox + (e.x + 0.5) * cell, oy + e.y * cell - 4);
  dot(run.player.x, run.player.y, Math.max(4, cell * 0.4), C.player);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + (run.player.x + 0.5) * cell, oy + (run.player.y + 0.5) * cell, Math.max(4, cell * 0.4), 0, Math.PI * 2);
  ctx.stroke();
}

function drawLegend(ctx, run, x, y) {
  ctx.textAlign = 'left';
  const rows = [
    ['●', C.player, 'You — lantern chart-maker'],
    ['⚑', exitUnlocked(run) ? C.exit : C.exitLocked,
      exitUnlocked(run) ? 'EXIT open — reach the flag!' : 'EXIT locked — needs ' + run.level.def.keys + ' key(s)'],
    ['🗝', C.key, 'Key ' + run.keysHeld + '/' + run.level.def.keys + ' held'],
    ['◆', C.gem, 'Gem +150 · ' + run.gemsTotal + ' banked'],
    ['▲', C.trap, 'Spike trap +3s'],
    ['●', C.warden, 'Warden touch +5s'],
  ];
  ctx.font = '16px system-ui, sans-serif';
  rows.forEach(([glyph, color, text], i) => {
    ctx.fillStyle = color;
    ctx.fillText(glyph, x, y + i * 26);
    ctx.fillStyle = C.text;
    ctx.fillText(text, x + 30, y + i * 26);
  });
  ctx.fillStyle = C.muted;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows / click a corridor', x, y + rows.length * 26 + 8);
  ctx.fillText('P pause · R restart · M mute', x, y + rows.length * 26 + 30);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// HUD values for the DOM bar (kept here so render owns presentation).
export function hudValues(run) {
  return {
    level: (run.levelIndex + 1) + '/' + LEVELS.length + ' · ' + run.level.def.name.replace('The ', ''),
    time: formatTime(run.totalMs + (run.screen === 'playing' || run.screen === 'paused' || run.screen === 'title' ? run.elapsedMs : 0)),
    moves: String(run.totalMoves),
    score: String(liveScore(run)),
    keys: '🗝 ' + run.keysHeld + '/' + run.level.def.keys,
    gems: '◆ ' + run.gemsTotal,
    charted: Math.round(exploredFraction(run) * 100) + '%',
    seed: 'SEED ' + run.seed,
  };
}
