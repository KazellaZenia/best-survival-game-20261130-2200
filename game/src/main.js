// EMBERFALL main loop: state machine (title / play / pause / gameover /
// victory), keyboard + mouse input, the survival tick, and the render call.
// The game is fully playable with no query param; ?shot= pins a demo state.

import { generateWorld } from './world.js';
import { createPlayer, movePlayer, drainSurvival, eatFood } from './player.js';
import { createWolfPack, spawnNightWolves, updateWolves, hitWolf, dawnBreaks } from './creatures.js';
import { createLabels, updateLabels, chopNearest, fishAtPond } from './gather.js';
import { createStructures, craftRecipe, placeCampfire, nearestLitFire, updateStructures } from './crafting.js';
import { createClock, isNight, dayNightCycle } from './daynight.js';
import { createAudio } from './audio.js';
import { createRenderer, renderFrame } from './render.js';
import { parseShot, applyShotState } from './shots.js';
import { SLOTS, WIN_DAY } from './config.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const audio = createAudio();

const input = {
  left: false, right: false, up: false, down: false, sprint: false,
};

function freshState(seed) {
  const world = generateWorld(seed);
  return {
    world,
    player: createPlayer(world.spawn),
    wolves: createWolfPack(),
    structures: createStructures(),
    labels: createLabels(),
    clock: createClock(),
    seed,
    screen: 'title',
    fishTimer: 0,
    dt: 0,
    nightSpawned: 0,
    time: 0,
  };
}

const { shot, seed } = parseShot();
let G = shot ? applyShotState(null, shot, seed) : freshState(seed);
if (shot) {
  G.screen = 'play';
  G.time = 0;
  G.nightSpawned = G.clock.day;
  G.fishTimer = 0;
  G.dt = 0;
}
G.audio = audio;

function restart() {
  const keepShot = shot;
  G = keepShot ? applyShotState(null, keepShot, seed) : freshState(seed);
  if (keepShot) {
    G.screen = 'play';
    G.nightSpawned = G.clock.day;
  }
  G.audio = audio;
  G.time = 0;
  G.dt = 0;
  G.fishTimer = 0;
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

window.addEventListener('keydown', (e) => {
  const k = e.code;
  if (KEYMAP[k]) {
    input[KEYMAP[k]] = true;
    e.preventDefault();
    return;
  }
  if (k === 'Space') {
    e.preventDefault();
    if (G.screen === 'title') { G.screen = 'play'; audio.ensure(); return; }
    if (G.screen === 'play') gatherOrAttack();
    return;
  }
  if (k === 'Enter') {
    if (G.screen === 'title') { G.screen = 'play'; audio.ensure(); }
    return;
  }
  if (k === 'KeyP' || k === 'Escape') {
    if (G.screen === 'play') G.screen = 'pause';
    else if (G.screen === 'pause') G.screen = 'play';
    return;
  }
  if (k === 'KeyM') { audio.toggleMute(); return; }
  if (k === 'KeyR') {
    if (G.screen === 'gameover' || G.screen === 'victory') restart();
    return;
  }
  if (G.screen !== 'play') return;
  if (k === 'KeyE') {
    // Eat the selected slot's food, if it is food.
    const kind = SLOTS[G.player.selected];
    if (eatFood(G.player, kind)) {
      G.labels.push({ x: G.player.x, y: G.player.y - 34, text: `Ate ${kind}`, color: '#8fe388', life: 1 });
      audio.pickup();
    }
    return;
  }
  if (k.startsWith('Digit')) {
    const n = parseInt(k.slice(5), 10);
    if (n >= 1 && n <= SLOTS.length) G.player.selected = n - 1;
    return;
  }
  if (k === 'KeyC') { G.showCraft = !G.showCraft; return; }
  if (k === 'KeyF') {
    if (placeCampfire(G.player, G.structures)) {
      G.labels.push({ x: G.player.x, y: G.player.y - 34, text: 'Campfire built', color: '#ffd23e', life: 1 });
      audio.craft();
    }
    return;
  }
  const craftKeys = { KeyT: 'torch', KeyG: 'wall', KeyX: 'axe', KeyK: 'cookedfish' };
  if (craftKeys[k]) {
    const res = craftRecipe(G.player, G.structures, craftKeys[k], G.labels, audio);
    if (!res.ok) {
      G.labels.push({ x: G.player.x, y: G.player.y - 34, text: res.why, color: '#ff7a6e', life: 1 });
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
});

canvas.addEventListener('mousedown', (e) => {
  audio.ensure();
  if (G.screen === 'title') { G.screen = 'play'; return; }
  if (G.screen !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (canvas.width / rect.width) + renderer.camX;
  const my = (e.clientY - rect.top) * (canvas.height / rect.height) + renderer.camY;
  // Clicking near the player gathers / attacks; clicking far away walks there.
  const d = Math.hypot(mx - G.player.x, my - G.player.y);
  if (d < 90) gatherOrAttack();
  else {
    G.clickTarget = { x: mx, y: my };
  }
});

function gatherOrAttack() {
  // A wolf in axe range is the priority; otherwise gather the nearest resource.
  const wolfHit = hitWolf(G.wolves, G.player, G.player.hasAxe ? 16 : 9);
  if (wolfHit) {
    G.player.swing = 0.28;
    audio.chop();
    if (wolfHit.killed) {
      G.labels.push({ x: G.player.x, y: G.player.y - 34, text: `+${wolfHit.meat} Wolf meat`, color: '#ff9a8a', life: 1 });
    }
    return;
  }
  chopNearest(G.world, G.player, G.labels, audio);
}

function tick(dt) {
  G.dt = dt;
  G.time += dt;
  if (G.screen !== 'play') return;
  const p = G.player;
  // Click-to-move target, if any, overrides the keys for this tick only.
  const eff = { left: input.left, right: input.right, up: input.up, down: input.down, sprint: input.sprint };
  if (G.clickTarget) {
    const dx = G.clickTarget.x - p.x;
    const dy = G.clickTarget.y - p.y;
    if (Math.hypot(dx, dy) < 14) G.clickTarget = null;
    else {
      eff.left = dx < -8;
      eff.right = dx > 8;
      eff.up = dy < -8;
      eff.down = dy > 8;
    }
  }
  movePlayer(p, eff, dt, G.world);
  const night = isNight(G.clock);
  const fire = nearestLitFire(G.structures, p.x, p.y, 170);
  p.nearFire = !!fire;
  drainSurvival(p, night, !!fire, dt);
  // Fishing: holding still at the pond edge.
  if (Math.hypot(p.x - G.world.pond.x, p.y - G.world.pond.y) < G.world.pond.rx + 40) {
    fishAtPond(G.world, p, G, G.labels, audio);
  } else {
    G.fishTimer = 0;
  }
  const cycle = dayNightCycle(G.clock, dt, G.seed);
  if (cycle.crossedNight && G.nightSpawned !== G.clock.day) {
    G.nightSpawned = G.clock.day;
    const n = spawnNightWolves(G.wolves, G.seed, p, G.clock.day);
    G.labels.push({ x: p.x, y: p.y - 40, text: `Night ${G.clock.day}: ${n} wolves approach…`, color: '#ff7a6e', life: 1.6 });
    audio.wind();
  }
  if (cycle.crossedDawn) {
    dawnBreaks(G.wolves);
    p.daysSurvived = G.clock.day - 1;
  }
  updateWolves(G.wolves, p, G.structures, dt, audio);
  updateStructures(G.structures, dt, G.clock.rain > 0.3);
  updateLabels(G.labels, dt);
  if (p.dead) G.screen = 'gameover';
  else if (G.clock.day > WIN_DAY) G.screen = 'victory';
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(dt);
  renderFrame(renderer, G, G.time);
  requestAnimationFrame(loop);
}

// Expose the state for the screenshot driver and for debugging.
window.__emberfall = G;
window.__shotReady = true;
requestAnimationFrame(loop);
