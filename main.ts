// LANTERN LABYRINTH — make.fun entry point (Node 22, standard library only).
// A lantern, a fogged labyrinth, three depths of keys and wardens: this
// file hands the game in, and nothing else in the repo needs a build step.
//
//   node main.ts                 hand-in: copy game/ + screenshots/ to
//                                $MAKEFUN_OUTPUT_DIR (or /output) and write
//                                dossier.json with the vendored library
//   node main.ts --self-test     headless verification of the game rules
//   node main.ts serve [--port]  play game/ locally in a browser

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const args = process.argv.slice(2);

if (args.includes('--self-test')) {
  const { runSelfTest } = await import('./game/src/selftest.js');
  process.exit((await runSelfTest()) ? 0 : 1);
} else if (args[0] === 'serve') {
  const { serveGame } = await import('./serve.ts');
  serveGame(args.slice(1));
} else {
  handIn();
}

function handIn(): void {
  const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  // The scorer's caps, so a local run refuses exactly what the gate would.
  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log('LANTERN LABYRINTH dossier written to ' + join(out, 'dossier.json'));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error('main.ts: no dossier.json written: ' + err.message);
    for (const line of explainRefusal(out, caps)) console.error('  ' + line);
    process.exitCode = 1;
  }
}

// buildDossier stops at its first refusal; this lists every obvious one —
// screenshot count/size/type and game tree size — so one local run shows
// all the fixes needed instead of one at a time.
function explainRefusal(out: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const shotsDir = join(out, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    const maxShots = caps.screenshots?.max ?? 4;
    const maxBytes = caps.screenshots?.max_bytes ?? 262144;
    if (shots.length === 0) found.push('screenshots/ holds no image (first by name is the cover)');
    if (shots.length > maxShots) found.push(`screenshots/ has ${shots.length} files (max ${maxShots}): ${shots.join(', ')}`);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const bytes = lstatSync(path).size;
      if (bytes > maxBytes) found.push(`screenshots/${name} is ${bytes} bytes (max ${maxBytes})`);
      const head = readFileSync(path).subarray(0, 3);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) found.push(`screenshots/${name} is neither PNG nor JPEG`);
    }
  } else {
    found.push('screenshots/ is missing');
  }
  const gameDir = join(out, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) found.push('game/index.html is missing');
  return found;
}
