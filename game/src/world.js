// EMBERFALL island generation: terrain tiles, pine forest, rock outcrops,
// berry bushes and a pond, all from one seed so every run replays exactly.

import { TILE, WORLD_TILES, TERRAIN } from './config.js';
import { makeRng, makeNoise, rngInt, rngRange } from './random.js';

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const noise = makeNoise(seed);
  const forestNoise = makeNoise(seed + 101);
  const tiles = new Uint8Array(WORLD_TILES * WORLD_TILES); // 0 grass, 1 forest floor, 2 sand, 3 water, 4 rock
  const cx = WORLD_TILES / 2;
  const cy = WORLD_TILES / 2;
  for (let ty = 0; ty < WORLD_TILES; ty++) {
    for (let tx = 0; tx < WORLD_TILES; tx++) {
      const dx = (tx - cx) / cx;
      const dy = (ty - cy) / cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n = noise(tx / WORLD_TILES, ty / WORLD_TILES);
      let t = 0;
      if (dist > 0.92) t = 2; // beach ring
      else if (dist > 0.98) t = 3; // outer water
      else if (n < 0.16) t = 4; // bare rock patches
      else if (forestNoise(tx / WORLD_TILES, ty / WORLD_TILES) > 0.62 && dist < 0.85) t = 1;
      tiles[ty * WORLD_TILES + tx] = t;
    }
  }
  // The pond: a fixed-ish hollow south-west of centre, carved from the noise.
  const pond = { x: (cx - 13) * TILE, y: (cy + 9) * TILE, rx: 5.2 * TILE, ry: 3.6 * TILE };
  for (let ty = 0; ty < WORLD_TILES; ty++) {
    for (let tx = 0; tx < WORLD_TILES; tx++) {
      const px = (tx + 0.5) * TILE - pond.x;
      const py = (ty + 0.5) * TILE - pond.y;
      if ((px * px) / (pond.rx * pond.rx) + (py * py) / (pond.ry * pond.ry) < 1) {
        tiles[ty * WORLD_TILES + tx] = 3;
      }
    }
  }

  const trees = [];
  const rocks = [];
  const bushes = [];
  const placeOn = (kind) => {
    for (let tries = 0; tries < 40; tries++) {
      const tx = rngInt(rng, 3, WORLD_TILES - 4);
      const ty = rngInt(rng, 3, WORLD_TILES - 4);
      const t = tiles[ty * WORLD_TILES + tx];
      if (kind === 'tree' && t !== 1 && t !== 0) continue;
      if (kind === 'rock' && t !== 4 && t !== 0) continue;
      if (kind === 'bush' && t !== 0 && t !== 1) continue;
      const x = (tx + rngRange(rng, 0.2, 0.8)) * TILE;
      const y = (ty + rngRange(rng, 0.2, 0.8)) * TILE;
      if (kind === 'tree') trees.push({ x, y, hp: 3, size: rngRange(rng, 0.85, 1.25), sway: rngRange(rng, 0, 6.28) });
      if (kind === 'rock') rocks.push({ x, y, hp: 4, size: rngRange(rng, 0.8, 1.3) });
      if (kind === 'bush') bushes.push({ x, y, berries: rngInt(rng, 2, 4), size: rngRange(rng, 0.9, 1.2) });
      return;
    }
  };
  for (let i = 0; i < 90; i++) placeOn('tree');
  for (let i = 0; i < 26; i++) placeOn('rock');
  for (let i = 0; i < 22; i++) placeOn('bush');

  const spawn = { x: cx * TILE, y: (cy - 2) * TILE };
  return { seed, tiles, trees, rocks, bushes, pond, spawn };
}

export function tileAt(world, px, py) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_TILES || ty >= WORLD_TILES) return 3;
  return world.tiles[ty * WORLD_TILES + tx];
}

export function isWaterTile(world, px, py) {
  return tileAt(world, px, py) === 3;
}

export function terrainColor(tile) {
  switch (tile) {
    case 1: return TERRAIN.forest;
    case 2: return TERRAIN.sand;
    case 3: return TERRAIN.water;
    case 4: return TERRAIN.rock;
    default: return TERRAIN.grass;
  }
}
