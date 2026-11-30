// EMBERFALL entry program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory
// (MAKEFUN_OUTPUT_DIR, outside the grader) and writes dossier.json there
// with buildDossier from ./vendor/makefun-game.ts. Deterministic: two runs
// over the same tree write the same bytes, because the dossier is canonical
// JSON and the copy preserves file bytes exactly.

import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname);
const OUT = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : resolve(ROOT, 'out');

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function main() {
  const gameSrc = join(ROOT, 'game');
  const shotsSrc = join(ROOT, 'screenshots');
  if (!existsSync(gameSrc)) {
    console.error('EMBERFALL: no game/ directory beside main.ts');
    process.exit(1);
  }
  if (!existsSync(shotsSrc)) {
    console.error('EMBERFALL: no screenshots/ directory beside main.ts');
    process.exit(1);
  }
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  cpSync(gameSrc, join(OUT, 'game'), { recursive: true });
  cpSync(shotsSrc, join(OUT, 'screenshots'), { recursive: true });
  try {
    const dossier = buildDossier(OUT, CAPS);
    writeFileSync(join(OUT, 'dossier.json'), dossier);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`EMBERFALL dossier refused: ${err.message}`);
      if (err.limit) console.error(`cap: ${err.limit}`);
      process.exit(1);
    }
    throw err;
  }
  console.log(`EMBERFALL dossier written to ${join(OUT, 'dossier.json')}`);
}

main();
