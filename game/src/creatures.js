// EMBERFALL wolves: night hunters. They spawn at the treeline after dark,
// stalk the player, attack in range, and flee when hurt or when dawn breaks.
// A slain wolf drops meat; a driven-off wolf counts toward the victory stats.

import {
  WOLF_HP, WOLF_SPEED, WOLF_DAMAGE, WOLF_ATTACK_SECONDS,
  WOLVES_PER_NIGHT, WOLF_MEAT_DROP, WORLD_PX,
} from './config.js';
import { makeRng, rngRange } from './random.js';
import { hurtPlayer } from './player.js';

export function createWolfPack() {
  return [];
}

export function spawnWolf(pack, rng, player, nightNumber) {
  // Spawn at the island edge, biased toward the player's side so the threat
  // is visible quickly, but never on top of the player.
  const angle = rngRange(rng, 0, Math.PI * 2);
  const dist = rngRange(rng, 420, 620);
  const x = Math.max(40, Math.min(WORLD_PX - 40, player.x + Math.cos(angle) * dist));
  const y = Math.max(40, Math.min(WORLD_PX - 40, player.y + Math.sin(angle) * dist));
  pack.push({
    x, y, hp: WOLF_HP + nightNumber * 4,
    speed: WOLF_SPEED + Math.min(30, nightNumber * 3),
    attackTimer: 0, state: 'stalk', // stalk | attack | flee
    growlTimer: rngRange(rng, 0, 2),
    flash: 0,
  });
}

export function spawnNightWolves(pack, seed, player, nightNumber) {
  const rng = makeRng(seed * 31 + nightNumber * 7919);
  const count = Math.min(2 + nightNumber, WOLVES_PER_NIGHT + 1);
  for (let i = 0; i < count; i++) spawnWolf(pack, rng, player, nightNumber);
  return count;
}

export function updateWolves(pack, player, structures, dt, audio) {
  const nearFire = structures.some((s) => s.kind === 'campfire' && s.lit &&
    Math.hypot(s.x - player.x, s.y - player.y) < 170);
  for (let i = pack.length - 1; i >= 0; i--) {
    const w = pack[i];
    if (w.flash > 0) w.flash -= dt;
    if (w.growlTimer > 0) w.growlTimer -= dt;
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (w.state === 'flee') {
      w.x -= (dx / dist) * w.speed * 1.4 * dt;
      w.y -= (dy / dist) * w.speed * 1.4 * dt;
      if (dist > 700) pack.splice(i, 1);
      continue;
    }
    // Wolves hesitate at a lit campfire's edge: they circle instead of charging.
    const fireBlock = nearFire && dist < 200;
    const step = fireBlock ? w.speed * 0.35 : w.speed;
    w.x += (dx / dist) * step * dt;
    w.y += (dy / dist) * step * dt;
    if (dist < 46) {
      w.attackTimer -= dt;
      if (w.attackTimer <= 0) {
        w.attackTimer = WOLF_ATTACK_SECONDS;
        hurtPlayer(player, WOLF_DAMAGE);
        if (audio) audio.growl();
      }
    }
    if (w.growlTimer <= 0 && dist < 420) {
      w.growlTimer = rngRange(makeRng((w.x | 0) + (w.y | 0)), 4, 9);
      if (audio) audio.growl();
    }
  }
  return nearFire;
}

export function hitWolf(pack, player, damage) {
  // The player's axe swing: hurt the nearest wolf in front of the player.
  let best = null;
  let bestDist = 78;
  for (const w of pack) {
    const d = Math.hypot(w.x - player.x, w.y - player.y);
    if (d < bestDist) { best = w; bestDist = d; }
  }
  if (!best) return null;
  best.hp -= damage;
  best.flash = 0.18;
  if (best.hp <= 0) {
    const idx = pack.indexOf(best);
    if (idx >= 0) pack.splice(idx, 1);
    player.inventory.meat = (player.inventory.meat || 0) + WOLF_MEAT_DROP;
    player.wolvesDrivenOff += 1;
    return { killed: true, meat: WOLF_MEAT_DROP };
  }
  best.state = 'flee';
  player.wolvesDrivenOff += 1;
  return { killed: false, fled: true };
}

export function dawnBreaks(pack) {
  // Dawn scatters whatever wolves remain.
  for (const w of pack) w.state = 'flee';
}
