// EMBERFALL deterministic screenshot states: ?shot=<name>&seed=1 pins the
// world, the time of day, the inventory and the built structures, so every
// screenshot replays exactly. The game is fully playable with no query param.

import { generateWorld } from './world.js';
import { createPlayer } from './player.js';
import { createWolfPack, spawnWolf } from './creatures.js';
import { makeRng, rngRange } from './random.js';

export function parseShot() {
  const q = new URLSearchParams(window.location.search);
  return {
    shot: q.get('shot') || null,
    seed: parseInt(q.get('seed') || '1', 10) || 1,
  };
}

function placePlayerNear(player, x, y) {
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
}

function buildCamp(player, structures, world, withWalls) {
  // A campfire just south-east of the player, plus optional shelter walls.
  const fx = player.x + 90;
  const fy = player.y + 60;
  structures.push({ kind: 'campfire', x: fx, y: fy, lit: true, flicker: 0 });
  if (withWalls) {
    structures.push({ kind: 'wall', x: fx - 60, y: fy - 30, lit: false, flicker: 0 });
    structures.push({ kind: 'wall', x: fx + 60, y: fy - 30, lit: false, flicker: 0 });
    structures.push({ kind: 'wall', x: fx, y: fy - 70, lit: false, flicker: 0 });
  }
  return { fx, fy };
}

export function applyShotState(G, shotName, seed) {
  const world = generateWorld(seed);
  const player = createPlayer(world.spawn);
  const wolves = createWolfPack();
  const structures = [];
  const labels = [];
  const clock = { time: 0.12, day: 1, rain: 0, rainTarget: 0, cloudX: 0, fog: 0 };
  const rng = makeRng(seed * 7 + 3);

  const state = { world, player, wolves, structures, labels, clock, seed, screen: 'play', fishTimer: 0, dt: 0 };
  if (shotName === 'start') {
    // Day 1 morning, fresh spawn at the island centre.
    clock.time = 0.08;
    clock.day = 1;
    player.health = 100;
    player.hunger = 96;
    placePlayerNear(player, world.spawn.x, world.spawn.y);
    return state;
  }
  if (shotName === 'day') {
    // Mid-day gathering: the cover shot. Player mid-swing at a pine, wood in
    // the inventory, a campfire already built, a wolf scouting the treeline.
    // clock.time carries the day: day 3 = 2 full days + 0.28 into day 3.
    clock.time = 2.28;
    clock.day = 3;
    player.health = 88;
    player.hunger = 71;
    player.inventory = { wood: 7, stone: 4, berry: 5, fish: 2, meat: 0 };
    player.woodGathered = 19;
    player.itemsCrafted = 2;
    // Pick a pine near the spawn so the cover is dense, not island-edge.
    const tree = world.trees.reduce((best, t) => {
      const d = Math.hypot(t.x - world.spawn.x, t.y - world.spawn.y);
      const bd = best ? Math.hypot(best.x - world.spawn.x, best.y - world.spawn.y) : Infinity;
      return d < bd && d > 60 ? t : best;
    }, null) || world.trees[0];
    placePlayerNear(player, tree.x - 40, tree.y + 8);
    player.facing = 1;
    player.swing = 0.2;
    buildCamp(player, structures, world, false);
    labels.push({ x: tree.x, y: tree.y - 40, text: '+3 Wood', color: '#e8c07a', life: 999 });
    const scout = { x: player.x + 300, y: player.y - 80, hp: 30, speed: 118, attackTimer: 0, state: 'stalk', growlTimer: 5, flash: 0 };
    wolves.push(scout);
    return state;
  }
  if (shotName === 'night') {
    // Night: campfire lit, the player warm inside its light, two wolves
    // closing in with red eyes, hunger dropping. Day 4 = 3 + 0.78.
    clock.time = 3.78;
    clock.day = 4;
    clock.fog = 0.7;
    player.health = 64;
    player.hunger = 43;
    player.inventory = { wood: 11, stone: 6, berry: 3, fish: 1, meat: 2 };
    player.hasAxe = true;
    player.hasTorch = true;
    player.woodGathered = 41;
    player.itemsCrafted = 4;
    placePlayerNear(player, world.spawn.x, world.spawn.y);
    const camp = buildCamp(player, structures, world, true);
    placePlayerNear(player, camp.fx - 70, camp.fy + 10);
    player.facing = 1;
    player.swing = 0.1;
    for (let i = 0; i < 2; i++) {
      spawnWolf(wolves, rng, player, 4);
      wolves[i].x = player.x + (i === 0 ? 300 : -260);
      wolves[i].y = player.y + (i === 0 ? -90 : 120);
    }
    return state;
  }
  if (shotName === 'build') {
    // Dawn: campfire + three shelter walls built, full inventory, the
    // survivor ready for another day. Day 6 = 5 + 0.03.
    clock.time = 5.03;
    clock.day = 6;
    player.health = 92;
    player.hunger = 82;
    player.inventory = { wood: 14, stone: 9, berry: 8, fish: 3, meat: 4 };
    player.hasAxe = true;
    player.hasTorch = true;
    player.woodGathered = 68;
    player.itemsCrafted = 7;
    player.wolvesDrivenOff = 3;
    placePlayerNear(player, world.spawn.x, world.spawn.y);
    const camp = buildCamp(player, structures, world, true);
    placePlayerNear(player, camp.fx - 40, camp.fy + 46);
    labels.push({ x: camp.fx, y: camp.fy - 44, text: 'Campfire built', color: '#ffd23e', life: 999 });
    return state;
  }
  if (shotName === 'storm') {
    // Dawn rain squall: grey light, rain streaks, campfire lit, the player
    // sheltering by the fire with a full pack. Day 8 = 7 + 0.05.
    clock.time = 7.05;
    clock.day = 8;
    clock.rain = 0.7;
    clock.rainTarget = 0.7;
    player.health = 77;
    player.hunger = 58;
    player.inventory = { wood: 9, stone: 7, berry: 6, fish: 4, meat: 1 };
    player.hasAxe = true;
    player.hasTorch = true;
    player.woodGathered = 84;
    player.itemsCrafted = 9;
    player.wolvesDrivenOff = 5;
    placePlayerNear(player, world.spawn.x, world.spawn.y);
    const camp = buildCamp(player, structures, world, true);
    placePlayerNear(player, camp.fx - 56, camp.fy + 20);
    const scout = { x: player.x + 380, y: player.y + 160, hp: 30, speed: 118, attackTimer: 0, state: 'stalk', growlTimer: 5, flash: 0 };
    wolves.push(scout);
    return state;
  }
  // Unknown shot name: plain fresh run.
  return state;
}
