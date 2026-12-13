// LANTERN LABYRINTH — browser wiring: run the loop, feed input into the
// rules, paint with render.js, keep the HUD honest, drain sound events.
// ?seed=N replays a labyrinth; ?shot=cover|deep|locked|complete stages a
// screenshot scene by bot play (see src/shots.js).

import { createRun, startRun, nextLevel, tryMove, tick, formatTime, liveScore } from './src/state.js';
import { drawGame, hudValues, mazeGeometry } from './src/render.js';
import { attachInput, directionToward } from './src/input.js';
import { playEvent, setMuted, isMuted } from './src/audio.js';
import { stageShot } from './src/shots.js';
import { randomSeed } from './src/random.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || randomSeed();
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const el = (id) => document.getElementById(id);

let run = shot ? stageShot(shot, seed) : createRun(seed);
if (!shot) {
  // Show level 1 behind the title so the first frame is already a maze.
  startRun(run);
  run.screen = 'title';
}

function showScreen() {
  el('title-screen').classList.toggle('hidden', run.screen !== 'title');
  el('pause-screen').classList.toggle('hidden', run.screen !== 'paused');
  el('level-screen').classList.toggle('hidden', run.screen !== 'levelComplete');
  el('complete-screen').classList.toggle('hidden', run.screen !== 'gameComplete');
  if (run.screen === 'levelComplete') {
    const r = run.levelResults[run.levelResults.length - 1];
    el('level-title').textContent = 'Depth ' + r.level + ' cleared! ⚑';
    el('level-stats').innerHTML =
      '⏱ ' + formatTime(r.seconds * 1000) + ' &nbsp;·&nbsp; 👣 ' + r.moves + ' moves<br>' +
      'Par bonus +' + r.parBonus + ' &nbsp;·&nbsp; ★ Score ' + liveScore(run);
  }
  if (run.screen === 'gameComplete') {
    const rows = run.levelResults.map((r) =>
      'Depth ' + r.level + ': ⏱ ' + formatTime(r.seconds * 1000) +
      ' · 👣 ' + r.moves + ' moves').join('<br>');
    el('complete-stats').innerHTML = rows +
      '<br><b>⏱ Total ' + formatTime(run.totalMs) + ' · 👣 ' + run.totalMoves +
      ' moves · ◆ ' + run.gemsTotal + ' gems</b>' +
      '<br><b>★ Final score ' + liveScore(run) + '</b> · Seed ' + run.seed;
  }
}

function updateHud() {
  const v = hudValues(run);
  el('hud-level').textContent = v.level;
  el('hud-time').textContent = v.time;
  el('hud-moves').textContent = v.moves;
  el('hud-score').textContent = v.score;
  el('hud-keys').textContent = v.keys;
  el('hud-gems').textContent = v.gems;
  el('hud-charted').textContent = v.charted;
  el('hud-seed').textContent = v.seed;
  el('message').textContent = run.message || '';
}

function command(name) {
  if (name === 'pause') {
    if (run.screen === 'playing') run.screen = 'paused';
    else if (run.screen === 'paused') run.screen = 'playing';
  } else if (name === 'restart') {
    run = createRun(randomSeed());
    startRun(run);
  } else if (name === 'mute') {
    setMuted(!isMuted());
    el('mute-btn').textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
  } else if (name === 'confirm') {
    if (run.screen === 'title') { startRun(run); }
    else if (run.screen === 'levelComplete') nextLevel(run);
    else if (run.screen === 'gameComplete') { run = createRun(randomSeed()); startRun(run); }
    else if (run.screen === 'paused') run.screen = 'playing';
  }
  showScreen();
  updateHud();
}

attachInput({
  canvas,
  onMove: (dir) => { if (run.screen === 'playing') tryMove(run, dir); },
  onCommand: command,
  cellAtPoint: (x, y) => {
    const g = mazeGeometry(run);
    const cell = {
      x: Math.floor((x - g.ox) / g.cell),
      y: Math.floor((y - g.oy) / g.cell),
    };
    if (cell.x < 0 || cell.y < 0 || cell.x >= g.cols || cell.y >= g.rows) return null;
    return directionToward(run.player, cell);
  },
});

el('start-btn').addEventListener('click', () => command('confirm'));
el('resume-btn').addEventListener('click', () => command('pause'));
el('next-btn').addEventListener('click', () => command('confirm'));
el('again-btn').addEventListener('click', () => command('confirm'));
el('pause-btn').addEventListener('click', () => command('pause'));
el('restart-btn').addEventListener('click', () => command('restart'));
el('mute-btn').addEventListener('click', () => command('mute'));

let last = performance.now();
function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;
  tick(run, dt);
  while (run.events.length) playEvent(run.events.shift());
  drawGame(ctx, run, now);
  updateHud();
  showScreen();
  requestAnimationFrame(frame);
}
showScreen();
updateHud();
requestAnimationFrame(frame);

// A handle for automated checks; harmless in normal play.
window.__lantern = { get run() { return run; }, command };
