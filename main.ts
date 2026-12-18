// Gilded Reef — Duel of Tides (make.fun best-card-game entry, Node 22).
//
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (index.html plus classic scripts and one stylesheet,
// no library, no network request, all art and sound procedural). This program
// hands the entry in: it copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json with the vendored make.fun
// library, refusing with a readable report if a dossier cap is exceeded.
//
// Play locally:  node serve.ts        then open http://localhost:8080
// Hand in locally (outside the grader):  MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: at most 4 screenshots of 256 KiB each (the first by
// name is the cover), game/ within the platform file/byte limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): boolean {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    return true;
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error('Check screenshots/ holds 1-4 PNG/JPEG images of at most 256 KiB each,');
    console.error('and game/index.html exists and is at most 1 MiB.');
    process.exitCode = 1;
    return false;
  }
}

copyEntry();
if (writeDossier()) {
  console.log(`Gilded Reef handed in: game/, screenshots/ and dossier.json written to ${out}`);
}
