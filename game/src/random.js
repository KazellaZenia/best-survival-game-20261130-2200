// EMBERFALL seeded RNG: mulberry32, one stream per world seed.
// Every screenshot state and every island replays exactly from its seed.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngRange(rng, min, max) {
  return min + rng() * (max - min);
}

export function rngInt(rng, min, max) {
  return Math.floor(rngRange(rng, min, max + 1));
}

export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// Small 2D value-noise field, deterministic per seed, for terrain patches.
export function makeNoise(seed) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const grid = 16;
  const vals = new Float32Array((grid + 1) * (grid + 1));
  for (let i = 0; i < vals.length; i++) vals[i] = rng();
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise(x, y) {
    // x, y in 0..1 across the island
    const gx = x * grid;
    const gy = y * grid;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const x1 = Math.min(grid, x0 + 1);
    const y1 = Math.min(grid, y0 + 1);
    const fx = smooth(gx - x0);
    const fy = smooth(gy - y0);
    const v00 = vals[y0 * (grid + 1) + x0];
    const v10 = vals[y0 * (grid + 1) + x1];
    const v01 = vals[y1 * (grid + 1) + x0];
    const v11 = vals[y1 * (grid + 1) + x1];
    const top = v00 + (v10 - v00) * fx;
    const bot = v01 + (v11 - v01) * fx;
    return top + (bot - top) * fy;
  };
}
