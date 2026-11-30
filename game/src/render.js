// EMBERFALL renderer: top-down canvas, camera that leads the player's
// movement, night lighting with a light radius around the player and the
// campfire, rain, fog, and a HUD drawn in the same art as the world.

import { TILE, WORLD_TILES, PALETTE, SLOTS, SLOT_LABEL, SLOT_COLOR, RECIPES, OBJECTIVE_LINES, WIN_DAY } from './config.js';
import { terrainColor } from './world.js';
import { isNight, daylight, sunMoonAngle } from './daynight.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = canvas.width;
  light.height = canvas.height;
  const lctx = light.getContext('2d');
  return { canvas, ctx, light, lctx, camX: 0, camY: 0 };
}

function cameraFor(r, player) {
  // The camera leads the movement direction, so danger shows before it arrives.
  const leadX = player.vx * 0.22;
  const leadY = player.vy * 0.22;
  const tx = player.x + leadX - r.canvas.width / 2;
  const ty = player.y + leadY - r.canvas.height / 2;
  r.camX += (tx - r.camX) * 0.12;
  r.camY += (ty - r.camY) * 0.12;
  r.camX = Math.max(0, Math.min(2048 - r.canvas.width, r.camX));
  r.camY = Math.max(0, Math.min(2048 - r.canvas.height, r.camY));
}

function drawTree(ctx, t, time) {
  const sway = Math.sin(time * 1.4 + t.sway) * 1.5;
  ctx.fillStyle = PALETTE.pineTrunk;
  ctx.fillRect(t.x - 3, t.y - 6, 6, 14);
  ctx.fillStyle = PALETTE.pine;
  const s = t.size;
  for (let i = 0; i < 3; i++) {
    const w = (26 - i * 7) * s;
    const y = t.y - 8 - i * 13 * s;
    ctx.beginPath();
    ctx.moveTo(t.x + sway * (i + 1) * 0.4 - w / 2, y);
    ctx.lineTo(t.x + sway * (i + 1) * 0.4, y - 16 * s);
    ctx.lineTo(t.x + sway * (i + 1) * 0.4 + w / 2, y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRock(ctx, rock) {
  ctx.fillStyle = PALETTE.rockFace;
  ctx.beginPath();
  ctx.ellipse(rock.x, rock.y, 20 * rock.size, 14 * rock.size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.ellipse(rock.x - 4 * rock.size, rock.y - 3 * rock.size, 9 * rock.size, 6 * rock.size, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, bush) {
  ctx.fillStyle = PALETTE.bush;
  ctx.beginPath();
  ctx.arc(bush.x - 8, bush.y, 10 * bush.size, 0, Math.PI * 2);
  ctx.arc(bush.x + 8, bush.y, 10 * bush.size, 0, Math.PI * 2);
  ctx.arc(bush.x, bush.y - 7, 11 * bush.size, 0, Math.PI * 2);
  ctx.fill();
  if (bush.berries > 0) {
    ctx.fillStyle = PALETTE.berryDot;
    for (let i = 0; i < bush.berries; i++) {
      ctx.beginPath();
      ctx.arc(bush.x - 8 + i * 8, bush.y - 4 + (i % 2) * 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWolf(ctx, w, night) {
  const dir = w.x < 0 ? 1 : 1;
  ctx.fillStyle = PALETTE.wolfFur;
  ctx.beginPath();
  ctx.ellipse(w.x, w.y, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // head, ears, tail
  ctx.beginPath();
  ctx.arc(w.x + 18, w.y - 4, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x + 14, w.y - 10);
  ctx.lineTo(w.x + 16, w.y - 17);
  ctx.lineTo(w.x + 20, w.y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x - 18, w.y - 2);
  ctx.lineTo(w.x - 30, w.y - 10);
  ctx.lineTo(w.x - 28, w.y + 2);
  ctx.closePath();
  ctx.fill();
  // legs
  ctx.fillRect(w.x - 12, w.y + 6, 4, 8);
  ctx.fillRect(w.x + 8, w.y + 6, 4, 8);
  // eyes: red at night, amber by day
  ctx.fillStyle = night ? PALETTE.wolfEye : '#ffb020';
  ctx.beginPath();
  ctx.arc(w.x + 21, w.y - 6, 2, 0, Math.PI * 2);
  ctx.fill();
  if (w.flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  void dir;
}

function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(time * 10) * 2 : 0;
  const swing = p.swing > 0 ? Math.sin((0.28 - p.swing) / 0.28 * Math.PI) * -0.9 : 0;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // legs
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(p.x - 8, p.y + 4 + bob, 6, 9);
  ctx.fillRect(p.x + 2, p.y + 4 - bob, 6, 9);
  // coat
  ctx.fillStyle = PALETTE.playerCoat;
  ctx.beginPath();
  ctx.roundRect(p.x - 11, p.y - 10, 22, 18, 5);
  ctx.fill();
  // axe in hand, swings on gather
  ctx.save();
  ctx.translate(p.x + p.facing * 12, p.y - 2);
  ctx.rotate(swing * p.facing);
  ctx.fillStyle = '#8a6a3e';
  ctx.fillRect(-2, -14, 4, 20);
  ctx.fillStyle = '#c8ccd4';
  ctx.fillRect(p.facing > 0 ? -2 : -12, -18, 12, 7);
  ctx.restore();
  // head + hat
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 18, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a4632';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 20, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(p.x - 11, p.y - 21, 22, 3);
  if (p.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,40,30,${p.hurtFlash})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 8, 20, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCampfire(ctx, s, time) {
  ctx.fillStyle = '#6e6e75';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 12, s.y + Math.sin(a) * 6, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!s.lit) return;
  const f = 1 + Math.sin(time * 9 + s.flicker * 3) * 0.12;
  ctx.fillStyle = PALETTE.fireEdge;
  ctx.beginPath();
  ctx.moveTo(s.x - 9 * f, s.y + 4);
  ctx.quadraticCurveTo(s.x - 4, s.y - 18 * f, s.x, s.y - 24 * f);
  ctx.quadraticCurveTo(s.x + 4, s.y - 18 * f, s.x + 9 * f, s.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireMid;
  ctx.beginPath();
  ctx.moveTo(s.x - 6 * f, s.y + 4);
  ctx.quadraticCurveTo(s.x - 2, s.y - 12 * f, s.x, s.y - 16 * f);
  ctx.quadraticCurveTo(s.x + 2, s.y - 12 * f, s.x + 6 * f, s.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.arc(s.x, s.y - 2, 3.5 * f, 0, Math.PI * 2);
  ctx.fill();
}

function drawWall(ctx, s) {
  ctx.fillStyle = '#8a6a3e';
  ctx.fillRect(s.x - 22, s.y - 18, 44, 8);
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(s.x - 22, s.y - 10, 44, 4);
  ctx.fillStyle = '#a8814e';
  for (let i = 0; i < 4; i++) ctx.fillRect(s.x - 20 + i * 11, s.y - 18, 3, 12);
}

function drawPond(ctx, pond, time) {
  ctx.fillStyle = TERRAIN_WATER;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 3; i++) {
    const rx = pond.rx * (0.4 + 0.2 * i);
    const ry = pond.ry * (0.4 + 0.2 * i);
    const off = Math.sin(time * 0.7 + i * 2) * 4;
    ctx.beginPath();
    ctx.ellipse(pond.x + off, pond.y, rx, ry * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

const TERRAIN_WATER = '#3f7fa8';

function drawLighting(r, G, night, lightLevel) {
  const { ctx, light, lctx } = r;
  const w = r.canvas.width;
  const h = r.canvas.height;
  const dark = night ? 0.72 : (1 - lightLevel) * 0.45;
  lctx.clearRect(0, 0, w, h);
  lctx.fillStyle = `rgba(8, 12, 34, ${Math.max(0, Math.min(0.78, dark))})`;
  lctx.fillRect(0, 0, w, h);
  const px = G.player.x - r.camX;
  const py = G.player.y - r.camY;
  const punch = (x, y, rad) => {
    const g = lctx.createRadialGradient(x, y, 10, x, y, rad);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.globalCompositeOperation = 'destination-out';
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, rad, 0, Math.PI * 2);
    lctx.fill();
    lctx.globalCompositeOperation = 'source-over';
  };
  punch(px, py, G.player.hasTorch ? 210 : 150);
  for (const s of G.structures) {
    if (s.kind === 'campfire' && s.lit) punch(s.x - r.camX, s.y - r.camY, 230);
  }
  ctx.drawImage(light, 0, 0);
}

function drawRain(ctx, G, time) {
  if (G.clock.rain < 0.05) return;
  ctx.strokeStyle = `rgba(180, 200, 230, ${0.35 * G.clock.rain})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137 + time * 340) % 1400) - 60;
    const y = ((i * 211 + time * 520) % 800) - 40;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 16);
  }
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${label} ${Math.ceil(value)}`, x + 5, y + h - 4);
}

function drawHud(r, G) {
  const { ctx } = r;
  const p = G.player;
  const w = r.canvas.width;
  ctx.textBaseline = 'middle';
  // top-left: health + hunger + stamina
  bar(ctx, 16, 16, 220, 18, p.health / 100, '#d83a2e', '♥', p.health);
  bar(ctx, 16, 40, 220, 18, p.hunger / 100, '#e8912a', '🍖', p.hunger);
  bar(ctx, 16, 64, 220, 8, p.stamina / 100, '#5fb8d8', '»', p.stamina);
  // top-center: day counter + sun/moon dial
  const cx = w / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(cx - 150, 12, 300, 34);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${G.clock.day} / ${WIN_DAY}`, cx - 40, 30);
  const ang = sunMoonAngle(G.clock);
  ctx.beginPath();
  ctx.arc(cx + 92, 29, 13, 0, Math.PI * 2);
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  const night = isNight(G.clock);
  ctx.fillStyle = night ? '#e8e4c8' : '#ffd23e';
  const ox = Math.cos(ang) * 8;
  const oy = Math.sin(ang) * 8;
  ctx.beginPath();
  ctx.arc(cx + 92 + ox, 29 + oy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '12px monospace';
  ctx.fillText(night ? 'NIGHT' : 'DAY', cx + 92, 52);
  // objective line: by time of day and progress, not just the day number
  const obj = isNight(G.clock) ? OBJECTIVE_LINES[2]
    : G.clock.day <= 1 ? OBJECTIVE_LINES[0]
    : G.clock.day <= 3 ? OBJECTIVE_LINES[1]
    : OBJECTIVE_LINES[3];
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  const ow = ctx.measureText(obj).width + 20;
  ctx.fillRect(cx - ow / 2, 52, ow, 22);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '13px monospace';
  ctx.fillText(obj, cx, 63);
  // bottom: inventory bar
  const slotW = 52;
  const totalW = SLOTS.length * (slotW + 6) - 6;
  const sx = (w - totalW) / 2;
  const sy = r.canvas.height - 58;
  SLOTS.forEach((kind, i) => {
    const x = sx + i * (slotW + 6);
    ctx.fillStyle = p.selected === i ? 'rgba(255,210,62,0.9)' : 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 2, sy - 2, slotW + 4, 52);
    ctx.fillStyle = '#1d2733';
    ctx.fillRect(x, sy, slotW, 48);
    ctx.fillStyle = SLOT_COLOR[kind];
    ctx.beginPath();
    ctx.arc(x + slotW / 2, sy + 18, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(p.inventory[kind] || 0), x + slotW / 2, sy + 38);
    ctx.font = '10px monospace';
    ctx.fillStyle = '#c8ccd4';
    ctx.fillText(`${i + 1} ${SLOT_LABEL[kind]}`, x + slotW / 2, sy + 46);
  });
  ctx.textAlign = 'left';
  // bottom-right: crafting quick list
  const bx = w - 240;
  const by = r.canvas.height - 158;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(bx - 8, by - 8, 232, 146);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('CRAFT  [C]', bx, by + 6);
  ctx.font = '11px monospace';
  RECIPES.forEach((rec, i) => {
    const y = by + 26 + i * 20;
    const afford = Object.entries(rec.cost).every(([k, v]) => (p.inventory[k] || 0) >= v);
    ctx.fillStyle = afford ? '#8fe388' : '#c8ccd4';
    const cost = Object.entries(rec.cost).map(([k, v]) => `${v} ${SLOT_LABEL[k] || k}`).join(' + ');
    ctx.fillText(`[${rec.key}] ${rec.name} — ${cost}`, bx, y);
  });
  // expanded crafting panel (C key)
  if (G.showCraft) {
    const pw = 460;
    const ph = 220;
    const px = (w - pw) / 2;
    const py = (r.canvas.height - ph) / 2 - 40;
    ctx.fillStyle = 'rgba(5, 8, 18, 0.92)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CRAFTING — press the recipe key', w / 2, py + 26);
    ctx.textAlign = 'left';
    ctx.font = '13px monospace';
    RECIPES.forEach((rec, i) => {
      const y = py + 56 + i * 30;
      const afford = Object.entries(rec.cost).every(([k, v]) => (G.player.inventory[k] || 0) >= v);
      ctx.fillStyle = afford ? '#8fe388' : '#ff9a8a';
      const cost = Object.entries(rec.cost).map(([k, v]) => `${v} ${SLOT_LABEL[k] || k}`).join(' + ');
      ctx.fillText(`[${rec.key}] ${rec.name} — ${cost}`, px + 18, y);
      ctx.fillStyle = '#c8ccd4';
      ctx.fillText(rec.blurb, px + 18, y + 14);
    });
    ctx.textAlign = 'left';
  }
  // wolf "!" edge indicators
  for (const wolf of G.wolves) {
    const sx2 = wolf.x - r.camX;
    const sy2 = wolf.y - r.camY;
    if (sx2 < 0 || sy2 < 0 || sx2 > w || sy2 > r.canvas.height) {
      const ex = Math.max(20, Math.min(w - 20, sx2));
      const ey = Math.max(20, Math.min(r.canvas.height - 20, sy2));
      ctx.fillStyle = '#ff3b30';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('!', ex, ey);
      ctx.font = '11px monospace';
      ctx.fillText('WOLF', ex, ey + 16);
    }
  }
  ctx.textAlign = 'left';
}

function drawScreen(r, G, kind, lines) {
  const { ctx } = r;
  ctx.fillStyle = 'rgba(5, 8, 18, 0.82)';
  ctx.fillRect(0, 0, r.canvas.width, r.canvas.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px monospace';
  ctx.fillText(kind, r.canvas.width / 2, 220);
  ctx.fillStyle = '#fff';
  ctx.font = '20px monospace';
  lines.forEach((l, i) => ctx.fillText(l, r.canvas.width / 2, 280 + i * 34));
  ctx.textAlign = 'left';
}

export function renderFrame(r, G, time) {
  const { ctx } = r;
  cameraFor(r, G.player);
  const night = isNight(G.clock);
  const lightLevel = daylight(G.clock);
  ctx.clearRect(0, 0, r.canvas.width, r.canvas.height);
  ctx.save();
  ctx.translate(-Math.round(r.camX), -Math.round(r.camY));
  // terrain tiles in view
  const x0 = Math.max(0, Math.floor(r.camX / TILE));
  const y0 = Math.max(0, Math.floor(r.camY / TILE));
  const x1 = Math.min(WORLD_TILES - 1, Math.ceil((r.camX + r.canvas.width) / TILE));
  const y1 = Math.min(WORLD_TILES - 1, Math.ceil((r.camY + r.canvas.height) / TILE));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const t = G.world.tiles[ty * WORLD_TILES + tx];
      ctx.fillStyle = terrainColor(t);
      ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
      if (t === 0 && ((tx * 7 + ty * 13) % 11 === 0)) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(tx * TILE + 8, ty * TILE + 10, 4, 8);
        ctx.fillRect(tx * TILE + 20, ty * TILE + 18, 4, 8);
      }
    }
  }
  drawPond(ctx, G.world.pond, time);
  // structures below the player
  for (const s of G.structures) {
    if (s.kind === 'wall') drawWall(ctx, s);
  }
  // entities sorted by y so nearer things overlap correctly
  const drawables = [];
  for (const t of G.world.trees) drawables.push({ y: t.y, f: () => drawTree(ctx, t, time) });
  for (const b of G.world.bushes) drawables.push({ y: b.y, f: () => drawBush(ctx, b) });
  for (const k of G.world.rocks) drawables.push({ y: k.y, f: () => drawRock(ctx, k) });
  for (const s of G.structures) {
    if (s.kind === 'campfire') drawables.push({ y: s.y, f: () => drawCampfire(ctx, s, time) });
  }
  for (const w of G.wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, night) });
  drawables.push({ y: G.player.y, f: () => drawPlayer(ctx, G.player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();
  // floating labels
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  for (const l of G.labels) {
    ctx.globalAlpha = Math.max(0, Math.min(1, l.life));
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, l.x, l.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.restore();
  // dusk tint, then night lighting with light radius
  if (!night && lightLevel < 0.75) {
    ctx.fillStyle = `rgba(64, 28, 8, ${(0.75 - lightLevel) * 0.35})`;
    ctx.fillRect(0, 0, r.canvas.width, r.canvas.height);
  }
  drawLighting(r, G, night, lightLevel);
  // night fog
  if (G.clock.fog > 0.05) {
    ctx.fillStyle = `rgba(140, 150, 180, ${G.clock.fog * 0.08})`;
    ctx.fillRect(0, 0, r.canvas.width, r.canvas.height);
  }
  drawRain(ctx, G, time);
  // red hurt vignette
  if (G.player.hurtFlash > 0) {
    ctx.strokeStyle = `rgba(255,40,30,${G.player.hurtFlash * 0.9})`;
    ctx.lineWidth = 26;
    ctx.strokeRect(0, 0, r.canvas.width, r.canvas.height);
  }
  drawHud(r, G);
  // state screens
  if (G.screen === 'title') {
    drawScreen(r, G, 'EMBERFALL', [
      '12-day island survival: 5 craftables, 3 structures, wolves every night',
      'WASD move · SHIFT sprint · SPACE chop / mine / gather · E eat · 1-5 inventory',
      'F campfire · C crafting · P pause · M mute',
      'Click to start — survive 12 days',
    ]);
  } else if (G.screen === 'pause') {
    drawScreen(r, G, 'PAUSED', ['P to resume', `Day ${G.clock.day} — health ${Math.ceil(G.player.health)}`]);
  } else if (G.screen === 'gameover') {
    drawScreen(r, G, 'YOU DID NOT SURVIVE', [
      `Survived ${G.clock.day} day${G.clock.day === 1 ? '' : 's'} · ${G.player.woodGathered} wood gathered`,
      `${G.player.itemsCrafted} items crafted · ${G.player.wolvesDrivenOff} wolves driven off`,
      'Press R to try again',
    ]);
  } else if (G.screen === 'victory') {
    drawScreen(r, G, 'YOU SURVIVED 12 DAYS', [
      `${G.player.woodGathered} wood gathered · ${G.player.itemsCrafted} items crafted`,
      `${G.player.wolvesDrivenOff} wolves driven off · the island is yours`,
      'Press R to play again',
    ]);
  }
}
