// EMBERFALL player: movement with acceleration, sprint stamina, and the
// survival meters — health, hunger, stamina — draining and regening by rule.

import {
  PLAYER_SPEED, PLAYER_SPRINT, PLAYER_RADIUS,
  HUNGER_DRAIN_DAY, HUNGER_DRAIN_NIGHT, HUNGER_DRAIN_SPRINT,
  STAMINA_MAX, STAMINA_SPRINT_DRAIN, STAMINA_REGEN,
  HEALTH_REGEN_CAMPFIRE, HEALTH_STARVE_DRAIN, HEALTH_COLD_DRAIN,
  WORLD_PX,
} from './config.js';
import { isWaterTile } from './world.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y,
    vx: 0, vy: 0,
    facing: 1, // 1 right, -1 left
    moving: false, sprinting: false,
    health: 100, hunger: 100, stamina: STAMINA_MAX,
    inventory: { wood: 0, stone: 0, berry: 0, fish: 0, meat: 0 },
    selected: 0, // inventory slot index
    hasAxe: false,
    hasTorch: false,
    swing: 0, // axe swing animation timer
    hurtFlash: 0,
    dead: false,
    daysSurvived: 0,
    woodGathered: 0,
    itemsCrafted: 0,
    wolvesDrivenOff: 0,
  };
}

export function movePlayer(player, input, dt, world) {
  let ix = 0;
  let iy = 0;
  if (input.left) ix -= 1;
  if (input.right) ix += 1;
  if (input.up) iy -= 1;
  if (input.down) iy += 1;
  const len = Math.hypot(ix, iy) || 1;
  ix /= len;
  iy /= len;
  player.moving = ix !== 0 || iy !== 0;
  const wantSprint = input.sprint && player.stamina > 1 && player.moving;
  player.sprinting = wantSprint;
  const speed = wantSprint ? PLAYER_SPRINT : PLAYER_SPEED;
  const accel = 1400;
  player.vx += ix * accel * dt;
  player.vy += iy * accel * dt;
  const vlen = Math.hypot(player.vx, player.vy);
  if (vlen > speed) {
    player.vx = (player.vx / vlen) * speed;
    player.vy = (player.vy / vlen) * speed;
  }
  if (!player.moving) {
    player.vx *= Math.max(0, 1 - 10 * dt);
    player.vy *= Math.max(0, 1 - 10 * dt);
  }
  const nx = player.x + player.vx * dt;
  const ny = player.y + player.vy * dt;
  const r = PLAYER_RADIUS;
  // Never step into water: check the target position before moving there.
  if (!isWaterTile(world, nx, player.y)) player.x = nx;
  if (!isWaterTile(world, player.x, ny)) player.y = ny;
  player.x = Math.max(r, Math.min(WORLD_PX - r, player.x));
  player.y = Math.max(r, Math.min(WORLD_PX - r, player.y));
  if (Math.abs(player.vx) > 8) player.facing = player.vx > 0 ? 1 : -1;
  if (player.swing > 0) player.swing -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
}

export function drainSurvival(player, isNight, nearFire, dt) {
  if (player.dead) return;
  let drain = isNight ? HUNGER_DRAIN_NIGHT : HUNGER_DRAIN_DAY;
  if (player.sprinting) drain += HUNGER_DRAIN_SPRINT;
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - STAMINA_SPRINT_DRAIN * dt);
  } else {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt);
  }
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - HEALTH_STARVE_DRAIN * dt);
  } else if (nearFire) {
    player.health = Math.min(100, player.health + HEALTH_REGEN_CAMPFIRE * dt);
  } else if (isNight) {
    player.health = Math.max(0, player.health - HEALTH_COLD_DRAIN * dt);
  }
  if (player.health <= 0) player.dead = true;
}

export function hurtPlayer(player, amount) {
  if (player.dead) return;
  player.health = Math.max(0, player.health - amount);
  player.hurtFlash = 0.45;
  if (player.health <= 0) player.dead = true;
}

export function eatFood(player, kind) {
  const table = { berry: 14, fish: 18, cookedfish: 38, meat: 26 };
  if (!table[kind]) return false;
  if ((player.inventory[kind] || 0) <= 0) return false;
  player.inventory[kind] -= 1;
  player.hunger = Math.min(100, player.hunger + table[kind]);
  return true;
}
