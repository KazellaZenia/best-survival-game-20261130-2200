// EMBERFALL crafting and building: recipes with visible costs, placed
// structures that persist on the map — campfire, torch, shelter walls,
// stone axe, cooked fish. Built things show up in every screenshot.

import { RECIPES } from './config.js';
import { addLabel } from './gather.js';

export function createStructures() {
  return [];
}

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

export function canAfford(player, recipe) {
  for (const [k, v] of Object.entries(recipe.cost)) {
    if ((player.inventory[k] || 0) < v) return false;
  }
  if (recipe.id === 'cookedfish' && !player.nearFire) return false;
  return true;
}

export function craftRecipe(player, structures, recipeId, labels, audio) {
  const recipe = recipeById(recipeId);
  if (!recipe) return { ok: false, why: 'unknown recipe' };
  if (!canAfford(player, recipe)) return { ok: false, why: 'not enough resources' };
  for (const [k, v] of Object.entries(recipe.cost)) player.inventory[k] -= v;
  player.itemsCrafted += 1;
  if (recipeId === 'campfire') {
    structures.push({ kind: 'campfire', x: player.x + player.facing * 44, y: player.y + 26, lit: true, flicker: 0 });
  } else if (recipeId === 'torch') {
    player.hasTorch = true;
  } else if (recipeId === 'wall') {
    structures.push({ kind: 'wall', x: player.x + player.facing * 40, y: player.y, lit: false, flicker: 0 });
  } else if (recipeId === 'axe') {
    player.hasAxe = true;
  } else if (recipeId === 'cookedfish') {
    player.inventory.cookedfish = (player.inventory.cookedfish || 0) + 1;
  }
  if (labels) addLabel(labels, player.x, player.y - 34, `Crafted ${recipe.name}`, '#ffd23e');
  if (audio) audio.craft();
  return { ok: true, recipe };
}

export function placeCampfire(player, structures) {
  const recipe = recipeById('campfire');
  if (!canAfford(player, recipe)) return false;
  for (const [k, v] of Object.entries(recipe.cost)) player.inventory[k] -= v;
  player.itemsCrafted += 1;
  structures.push({ kind: 'campfire', x: player.x + player.facing * 44, y: player.y + 26, lit: true, flicker: 0 });
  return true;
}

export function nearestLitFire(structures, x, y, range) {
  for (const s of structures) {
    if (s.kind === 'campfire' && s.lit && Math.hypot(s.x - x, s.y - y) < range) return s;
  }
  return null;
}

export function updateStructures(structures, dt, raining) {
  for (const s of structures) {
    s.flicker += dt;
    if (s.kind === 'campfire' && raining) {
      // Rain douses an unprotected fire slowly; a wall beside it shelters it.
      const sheltered = structures.some((o) => o.kind === 'wall' && Math.hypot(o.x - s.x, o.y - s.y) < 90);
      if (!sheltered) s.rainSoak = (s.rainSoak || 0) + dt;
      if ((s.rainSoak || 0) > 14) s.lit = false;
    }
  }
}
