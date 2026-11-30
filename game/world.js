// EMBERFALL VALE — world generation: pines, berry bushes, rocks, herbs, the river,
// the clearing where the survivor starts, and the animals that live in it.
// Deterministic: the same seed always grows the same vale.
import { CONFIG } from './config.js';

// mulberry32 — small seeded random number generator.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function scatter(rng, count, margin, w, h) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({ x: margin + rng() * (w - margin * 2), y: margin + rng() * (h - margin * 2) });
  }
  return out;
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const W = CONFIG.worldWidth, H = CONFIG.worldHeight;
  const world = {
    seed,
    trees: [], rocks: [], bushes: [], herbs: [], stumps: [],
    fires: [], shelters: [], tents: [], snares: [], smokers: [],
    rabbits: [], deer: [], wolves: [],
    // The river runs north-south on the west side, with a bend.
    river: { x: 330, width: 90, bend: 120 },
    clearing: { x: W / 2, y: H / 2 },
  };

  for (const p of scatter(rng, 90, 90, W, H)) {
    if (Math.abs(p.x - world.river.x) < 130) continue; // keep the river clear
    if (Math.hypot(p.x - world.clearing.x, p.y - world.clearing.y) < 190) continue;
    world.trees.push({ x: p.x, y: p.y, hp: CONFIG.chopHitsTree, maxHp: CONFIG.chopHitsTree, kind: rng() < 0.25 ? 'birch' : 'pine', sway: rng() * Math.PI * 2 });
  }
  for (const p of scatter(rng, 46, 80, W, H)) {
    if (Math.abs(p.x - world.river.x) < 120) continue;
    world.rocks.push({ x: p.x, y: p.y, hp: CONFIG.mineHitsRock, maxHp: CONFIG.mineHitsRock, size: 14 + rng() * 16 });
  }
  for (const p of scatter(rng, 26, 90, W, H)) {
    if (Math.abs(p.x - world.river.x) < 120) continue;
    world.bushes.push({ x: p.x, y: p.y, hp: 1, maxHp: 1, berries: 3 });
  }
  for (const p of scatter(rng, 20, 90, W, H)) {
    world.herbs.push({ x: p.x, y: p.y, hp: 1, maxHp: 1 });
  }
  for (let i = 0; i < 7; i++) {
    const p = scatter(rng, 1, 200, W, H)[0];
    world.rabbits.push({ x: p.x, y: p.y, vx: 0, vy: 0, hp: 5, state: 'graze', timer: 1 + rng() * 3, fleeX: 0, fleeY: 0 });
  }
  for (let i = 0; i < 4; i++) {
    const p = scatter(rng, 1, 260, W, H)[0];
    world.deer.push({ x: p.x, y: p.y, vx: 0, vy: 0, hp: 12, state: 'graze', timer: 2 + rng() * 4, fleeX: 0, fleeY: 0 });
  }
  return world;
}

// Is this point in the river? The river bends with a sine curve.
export function inRiver(world, x, y) {
  const cx = world.river.x + Math.sin(y / 420) * world.river.bend;
  return Math.abs(x - cx) < world.river.width / 2;
}

// Is this point near a campfire (warm + safe)?
export function nearFire(world, x, y) {
  for (const f of world.fires) {
    if (Math.hypot(f.x - x, f.y - y) < CONFIG.fireWarmRadius) return f;
  }
  return null;
}

// Is this point inside a shelter?
export function insideShelter(world, x, y) {
  for (const s of world.shelters) {
    if (Math.hypot(s.x - x, s.y - y) < 70) return s;
  }
  return null;
}

export function clampToWorld(x, y) {
  return {
    x: Math.max(30, Math.min(CONFIG.worldWidth - 30, x)),
    y: Math.max(30, Math.min(CONFIG.worldHeight - 30, y)),
  };
}
