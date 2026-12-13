// Input: keyboard (WASD/arrows, held keys repeat), mouse (click an
// adjacent corridor cell to step there; click farther to step toward it),
// and the small command keys. Emits intents; state.js decides the rules.

const KEY_DIRS = {
  ArrowUp: 0, KeyW: 0,
  ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2,
  ArrowLeft: 3, KeyA: 3,
};

export function attachInput({ onMove, onCommand, canvas, cellAtPoint }) {
  const held = new Set();
  let repeatTimer = null;

  const fireHeld = () => {
    const dirs = [...held];
    if (dirs.length) onMove(dirs[dirs.length - 1]);
  };

  window.addEventListener('keydown', (e) => {
    if (e.code in KEY_DIRS) {
      e.preventDefault();
      if (!held.has(KEY_DIRS[e.code])) {
        held.add(KEY_DIRS[e.code]);
        onMove(KEY_DIRS[e.code]); // answer at once, then repeat while held
        clearInterval(repeatTimer);
        repeatTimer = setInterval(fireHeld, 140);
      }
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyP' || e.code === 'Escape') onCommand('pause');
    else if (e.code === 'KeyR') onCommand('restart');
    else if (e.code === 'KeyM') onCommand('mute');
    else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); onCommand('confirm'); }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code in KEY_DIRS) {
      held.delete(KEY_DIRS[e.code]);
      if (!held.size) clearInterval(repeatTimer);
    }
  });
  window.addEventListener('blur', () => { held.clear(); clearInterval(repeatTimer); });

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const dir = cellAtPoint(x, y);
    if (dir !== null && dir !== undefined) onMove(dir);
  });

  return { held };
}

// Direction from the player toward a clicked maze cell: adjacent clicks
// step exactly there; farther clicks step along the dominant axis.
export function directionToward(player, cell) {
  const dx = cell.x - player.x, dy = cell.y - player.y;
  if (dx === 0 && dy === 0) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 1 : 3;
  return dy > 0 ? 2 : 0;
}
