// EMBERFALL gathering: chop pines for wood, mine rocks for stone, pick berry
// bushes for food, fish the pond. Every pickup pops a floating label and a
// sound instantly, so the input always reads.

import {
  GATHER_RANGE, CHOP_HITS, MINE_HITS, AXE_MULTIPLIER, FISH_SECONDS,
} from './config.js';
import { isWaterTile } from './world.js';

export function createLabels() {
  return [];
}

export function addLabel(labels, x, y, text, color) {
  labels.push({ x, y, text, color: color || '#ffffff', life: 1.1 });
}

export function updateLabels(labels, dt) {
  for (let i = labels.length - 1; i >= 0; i--) {
    const l = labels[i];
    l.life -= dt;
    l.y -= 26 * dt;
    if (l.life <= 0) labels.splice(i, 1);
  }
}

function nearestOf(list, player, range) {
  let best = null;
  let bestDist = range;
  for (const e of list) {
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d < bestDist) { best = e; bestDist = d; }
  }
  return best;
}

export function nearestResource(world, player) {
  const tree = nearestOf(world.trees, player, GATHER_RANGE);
  const rock = nearestOf(world.rocks, player, GATHER_RANGE);
  const bush = nearestOf(world.bushes.filter((b) => b.berries > 0), player, GATHER_RANGE);
  const cands = [];
  if (tree) cands.push({ kind: 'tree', e: tree, d: Math.hypot(tree.x - player.x, tree.y - player.y) });
  if (rock) cands.push({ kind: 'rock', e: rock, d: Math.hypot(rock.x - player.x, rock.y - player.y) });
  if (bush) cands.push({ kind: 'bush', e: bush, d: Math.hypot(bush.x - player.x, bush.y - player.y) });
  cands.sort((a, b) => a.d - b.d);
  return cands[0] || null;
}

export function chopNearest(world, player, labels, audio) {
  const res = nearestResource(world, player);
  if (!res) return null;
  player.swing = 0.28;
  const mult = player.hasAxe ? AXE_MULTIPLIER : 1;
  if (res.kind === 'tree') {
    res.e.hp -= 1;
    if (audio) audio.chop();
    if (res.e.hp <= 0) {
      const idx = world.trees.indexOf(res.e);
      if (idx >= 0) world.trees.splice(idx, 1);
      const gain = 3 * mult;
      player.inventory.wood += gain;
      player.woodGathered += gain;
      addLabel(labels, res.e.x, res.e.y - 20, `+${gain} Wood`, '#e8c07a');
      if (audio) audio.pickup();
      return { kind: 'tree', felled: true, gain };
    }
    return { kind: 'tree', felled: false };
  }
  if (res.kind === 'rock') {
    res.e.hp -= 1;
    if (audio) audio.chop();
    if (res.e.hp <= 0) {
      const idx = world.rocks.indexOf(res.e);
      if (idx >= 0) world.rocks.splice(idx, 1);
      const gain = 2 * mult;
      player.inventory.stone += gain;
      addLabel(labels, res.e.x, res.e.y - 20, `+${gain} Stone`, '#c8ccd4');
      if (audio) audio.pickup();
      return { kind: 'rock', mined: true, gain };
    }
    return { kind: 'rock', mined: false };
  }
  // bush: picking is instant, one berry per press
  res.e.berries -= 1;
  player.inventory.berry += 1;
  addLabel(labels, res.e.x, res.e.y - 20, '+1 Berries', '#ff7a9e');
  if (audio) audio.pickup();
  return { kind: 'bush', picked: true, gain: 1 };
}

export function fishAtPond(world, player, state, labels, audio) {
  // Standing at the pond edge and holding the fish action: one fish per
  // FISH_SECONDS of patience. A rod is not required; by hand is just slow.
  const nearPond = Math.hypot(player.x - world.pond.x, player.y - world.pond.y) < world.pond.rx + 30;
  const onWaterEdge = isWaterTile(world, player.x, player.y + 30) || nearPond;
  if (!onWaterEdge) return false;
  state.fishTimer = (state.fishTimer || 0) + state.dt;
  if (state.fishTimer >= FISH_SECONDS) {
    state.fishTimer = 0;
    player.inventory.fish += 1;
    addLabel(labels, player.x, player.y - 30, '+1 Fish', '#7fd4f0');
    if (audio) audio.pickup();
    return true;
  }
  return false;
}
