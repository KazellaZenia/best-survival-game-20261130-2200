// EMBERFALL entry program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory
// (MAKEFUN_OUTPUT_DIR, outside the grader) and writes dossier.json there
// with buildDossier from ./vendor/makefun-game.ts. Deterministic: two runs
// over the same tree write the same bytes, because the dossier is canonical
// JSON and the copy preserves file bytes exactly.
// Grader note: the output directory itself is a root-owned mount point the
// program user cannot remove, so main() clears only the entries inside it
// (clearChildren), never the directory itself.

import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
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

// The grader's output directory is a root-owned mount point: this program
// may write inside it but must never remove, rename, recreate or chmod the
// directory itself. So clear only the entries inside it. Copies made from
// the read-only repo keep their read-only modes (0444 files, 0555 dirs),
// so each child tree is chmodded writable first, best-effort, or its own
// removal would fail on a second run into the same directory.
function makeWritableTree(path) {
  try {
    const st = lstatSync(path);
    if (st.isDirectory()) {
      for (const child of readdirSync(path)) makeWritableTree(join(path, child));
      chmodSync(path, 0o755);
    } else if (!st.isSymbolicLink()) {
      chmodSync(path, 0o644);
    }
  } catch {
    // best effort: a chmod failure must not fail the run; rmSync below
    // still tries, and force:true swallows a missing target.
  }
}

function clearChildren(dir) {
  for (const child of readdirSync(dir)) {
    const childPath = join(dir, child);
    makeWritableTree(childPath);
    rmSync(childPath, { recursive: true, force: true });
  }
}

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
  mkdirSync(OUT, { recursive: true });
  clearChildren(OUT);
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
