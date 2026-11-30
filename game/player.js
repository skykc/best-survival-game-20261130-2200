// EMBERFALL VALE — the survivor: movement, dodge, the five gauges, and eating/drinking.
// Gauges: Health, Hunger, Thirst, Warmth, Energy. Empty Hunger/Thirst/Warmth eat Health.
import { CONFIG } from './config.js';
import { inRiver, nearFire, insideShelter, clampToWorld } from './world.js';

export function createPlayer(world) {
  return {
    x: world.clearing.x, y: world.clearing.y,
    vx: 0, vy: 0, facing: 1, moving: false,
    dodgeTimer: 0, dodgeCooldown: 0, dodgeDirX: 1, dodgeDirY: 0,
    attackTimer: 0, attackCooldown: 0,
    hp: 100, hunger: 82, thirst: 78, warmth: 88, energy: 90,
    torchLit: false, hasSpear: false, hasAxe: false, hasPick: false,
    sleeping: false, dead: false, hurtFlash: 0,
  };
}

export function updatePlayer(state, dt, input) {
  const p = state.player;
  if (p.dead) return;
  const night = state.isNight;
  const storm = state.weather.storm;

  // --- movement (WASD / arrows), Space dodges ---
  let mx = 0, my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my) || 1;
  mx /= len; my /= len;
  p.moving = mx !== 0 || my !== 0;

  p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
  if (input.dodge && p.dodgeCooldown <= 0 && p.dodgeTimer <= 0 && p.energy > 8) {
    p.dodgeTimer = 0.22;
    p.dodgeCooldown = CONFIG.dodgeCooldownSec;
    p.energy -= 6;
    p.dodgeDirX = mx !== 0 || my !== 0 ? mx : p.facing;
    p.dodgeDirY = my;
    state.audio.play('dodge');
  }
  if (p.dodgeTimer > 0) {
    p.dodgeTimer -= dt;
    p.x += p.dodgeDirX * CONFIG.dodgeSpeed * dt;
    p.y += p.dodgeDirY * CONFIG.dodgeSpeed * dt;
  } else if (p.moving && !p.sleeping) {
    const speed = CONFIG.playerSpeed * (p.energy < 20 ? 0.7 : 1);
    p.x += mx * speed * dt;
    p.y += my * speed * dt;
    if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  }
  const clamped = clampToWorld(p.x, p.y);
  p.x = clamped.x; p.y = clamped.y;
  if (inRiver(state.world, p.x, p.y)) { p.x -= mx * 30 * dt; p.y -= my * 30 * dt; } // the river pushes back; drink with E instead

  p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  p.attackTimer = Math.max(0, p.attackTimer - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt * 3);

  // --- gauges ---
  const d = CONFIG.drain;
  const fire = nearFire(state.world, p.x, p.y);
  const shelter = insideShelter(state.world, p.x, p.y);
  if (p.sleeping && shelter) {
    p.energy = Math.min(100, p.energy + CONFIG.restore.sleepEnergyPerSec * dt);
    p.hp = Math.min(100, p.hp + CONFIG.restore.sleepHpPerSec * dt);
    p.hunger = Math.max(0, p.hunger - 0.4 * dt);
  } else {
    p.energy = Math.max(0, p.energy - d.energyPerSec * dt * (p.moving ? 1.6 : 1));
    p.hunger = Math.max(0, p.hunger - d.hungerPerSec * dt);
    p.thirst = Math.max(0, p.thirst - d.thirstPerSec * dt);
    let warmDrain = night ? d.warmthPerSecNight : d.warmthPerSecDay;
    if (storm) warmDrain = d.warmthPerSecStorm;
    if (fire) warmDrain = -6; // standing by the fire warms you up
    if (shelter) warmDrain = Math.min(warmDrain, 0.1);
    if (p.torchLit) warmDrain -= 0.8;
    p.warmth = Math.max(0, Math.min(100, p.warmth - warmDrain * dt));
  }
  if (p.hunger <= 0) p.hp -= d.starveHpPerSec * dt;
  if (p.thirst <= 0) p.hp -= d.dehydrateHpPerSec * dt;
  if (p.warmth <= 0) p.hp -= d.freezeHpPerSec * dt;
  if (p.hp <= 0) { p.hp = 0; p.dead = true; state.audio.play('death'); }
}

export function eatItem(state, item) {
  const p = state.player;
  const inv = state.inv;
  const r = CONFIG.restore;
  if (!inv[item] || inv[item] <= 0) return false;
  if (item === 'berry') { inv.berry--; p.hunger = Math.min(100, p.hunger + r.berryHunger); p.hp = Math.min(100, p.hp + r.berryHp); }
  else if (item === 'meat') { inv.meat--; p.hunger = Math.min(100, p.hunger + r.meatHunger); p.hp = Math.max(0, p.hp - 3); addLog(state, 'Raw meat: filling, but your stomach turns. Cook it at a fire.'); }
  else if (item === 'cooked') { inv.cooked--; p.hunger = Math.min(100, p.hunger + r.cookedMeatHunger); p.hp = Math.min(100, p.hp + r.cookedMeatHp); }
  else if (item === 'water') { inv.water--; p.thirst = Math.min(100, p.thirst + r.waterThirst); p.hp = Math.max(0, p.hp + r.rawWaterHp); addLog(state, 'River water, raw: thirst down, but it was not clean. Boil it at a fire.'); }
  else if (item === 'medicine') { inv.medicine--; p.hp = Math.min(100, p.hp + 25); }
  else if (item === 'bandage') { inv.bandage--; p.hp = Math.min(100, p.hp + 12); }
  else return false;
  state.audio.play('eat');
  spawnFloater(state, p.x, p.y - 30, '+' + item, '#ffe9a8');
  return true;
}

export function hurtPlayer(state, amount, source) {
  const p = state.player;
  if (p.dead || p.dodgeTimer > 0) return; // a dodge roll avoids the bite
  p.hp = Math.max(0, p.hp - amount);
  p.hurtFlash = 1;
  state.audio.play('hurt');
  spawnFloater(state, p.x, p.y - 34, '-' + amount + ' HP', '#ff6b5e');
  addLog(state, source + ' bites you! (-' + amount + ' HP)');
  if (p.hp <= 0) { p.dead = true; state.audio.play('death'); }
}

export function addLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 5) state.log.pop();
}

export function spawnFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.2 });
}
