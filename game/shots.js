// EMBERFALL VALE — deterministic screenshot mode.
// ?shot=cover|night|craft|storm arranges a real, playable game state for the shot:
// the same code path as play, only the starting state is staged.
import { CONFIG } from './config.js';

function placeNearClearing(state, dx, dy) {
  const c = state.world.clearing;
  return { x: c.x + dx, y: c.y + dy };
}

function addFire(state, dx, dy) {
  const p = placeNearClearing(state, dx, dy);
  state.world.fires.push({ x: p.x, y: p.y, fuel: 100 });
  return p;
}

function addShelter(state, dx, dy) {
  const p = placeNearClearing(state, dx, dy);
  state.world.shelters.push({ x: p.x, y: p.y });
  return p;
}

function addWolvesNear(state, n, dist) {
  const p = state.player;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.6;
    state.world.wolves.push({
      x: p.x + Math.cos(a) * dist, y: p.y + Math.sin(a) * dist,
      vx: 0, vy: 0, hp: 30, state: 'stalk', timer: 3, attackCooldown: 0, howlTimer: 0,
    });
  }
}

// Keep deer and wolves apart in staged shots so their bodies and labels never stack.
function separateAnimals(state, minDist) {
  for (const d of state.world.deer) {
    for (const w of state.world.wolves) {
      const dx = d.x - w.x, dy = d.y - w.y;
      const dist = Math.hypot(dx, dy);
      if (dist < minDist) {
        const l = dist || 1;
        d.x = w.x + (dx / l) * minDist;
        d.y = w.y + (dy / l) * minDist;
      }
    }
  }
}

function setClock(state, day, hour) {
  state.day = day;
  state.clockHour = hour;
  state.clockSec = ((hour - CONFIG.startHour + 24) % 24) * (CONFIG.dayLengthSec / 24);
  state.isNight = hour >= CONFIG.nightStartHour || hour < CONFIG.nightEndHour;
}

function enrichInventory(state) {
  state.inv = { wood: 14, stone: 9, fiber: 8, berry: 5, herb: 4, meat: 2, cooked: 1, water: 2, torch: 1, spear: 1 };
  state.player.hasSpear = true;
  state.player.torchLit = true;
}

export function setupShot(state, shot) {
  state.showTitle = false;
  const p = state.player;
  const c = state.world.clearing;
  p.x = c.x; p.y = c.y;
  state.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.viewWidth, p.x - CONFIG.viewWidth / 2));
  state.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.viewHeight, p.y - CONFIG.viewHeight / 2));

  if (shot === 'cover') {
    // Day: chopping a tree mid-frame, wolf at the edge, fire + shelter built, full HUD.
    setClock(state, 1, 11);
    enrichInventory(state);
    addFire(state, -150, 90);
    addShelter(state, 190, -70);
    state.world.snares.push({ x: c.x - 260, y: c.y + 120, armed: true, timer: 0 });
    // A tree right beside the player, half-chopped, to read as "gathering".
    const tree = state.world.trees.find((t) => Math.hypot(t.x - c.x, t.y - c.y) < 400);
    if (tree) { tree.x = c.x + 60; tree.y = c.y - 30; tree.hp = 1; }
    addWolvesNear(state, 1, 430);
    separateAnimals(state, 160);
    p.hunger = 68; p.thirst = 74; p.warmth = 92; p.energy = 81;
    state.radioShown = ['VALE RADIO: "Wolves hunt after dark. Keep a fire between you and the trees. — Mara"'];
    state.log = ['Pine felled: +3 Wood. The Vale thins a little.', 'Berry picked. 2 left on this bush.'];
    state.decisionLine = 'Wood: burn it for warmth, or save it for a shelter?';
  } else if (shot === 'night') {
    // Night 2: firelight + torch, wolves circling, Warmth low, radio log visible.
    setClock(state, 2, 22);
    enrichInventory(state);
    addFire(state, -120, 60);
    addShelter(state, 200, -60);
    addWolvesNear(state, 3, 300);
    separateAnimals(state, 160);
    state.world.wolves[0].hp = 18; // a wounded wolf, so its HP bar reads in the shot
    p.warmth = 34; p.hunger = 41; p.thirst = 52; p.energy = 48; p.hp = 76;
    state.radioShown = [
      'VALE RADIO: "A storm is coming over the ridge. Shelter is not optional. — Mara"',
      'VALE RADIO: "Day two. The river water is safe only boiled. Learn it once. — Old Thom"',
    ];
    state.log = ['Night 2 falls. The wolves are out — stay near the fire.', 'Wolf driven off! +1 Raw Meat.'];
    state.flags.wolfRepelled = true;
    state.decisionLine = 'NIGHT: stay by the fire, or risk the dark for rare herbs?';
  } else if (shot === 'craft') {
    // Crafting menu open, shelter ghost placement, the build-or-save decision.
    setClock(state, 1, 15);
    state.inv = { wood: 9, stone: 5, fiber: 6, berry: 3, herb: 2, meat: 1, cooked: 0, water: 1 };
    state.player.hasSpear = false;
    addFire(state, -170, 80);
    state.craftingOpen = true;
    state.radioShown = ['VALE RADIO: "Berries by the river, herbs by the pines. The Vale provides, if you ask right."'];
    state.log = ['Campfire built. Warmth + light. Cook meat here.'];
    state.decisionLine = 'Build a shelter (8 wood + 4 fiber) — or save wood for the fire?';
  } else if (shot === 'storm') {
    // Storm: rain, lightning, shelter nearby, Hunger critical, the rest-or-forage choice.
    setClock(state, 3, 19);
    state.weather.storm = true;
    state.weather.rain = 1;
    state.weather.stormTimer = 30;
    enrichInventory(state);
    addFire(state, -140, 70);
    addShelter(state, 180, -50);
    addWolvesNear(state, 1, 480);
    separateAnimals(state, 160);
    // A flash caught in the frame + a full sky of rain: the storm must read at a glance.
    state.weather.lightning = 0.35;
    for (let i = 0; i < 140; i++) {
      state.weather.drops.push({
        x: state.camera.x + Math.random() * 1280,
        y: state.camera.y + Math.random() * 800,
        vx: -60, vy: 700 + Math.random() * 200,
      });
    }
    p.hunger = 12; p.thirst = 38; p.warmth = 29; p.energy = 36; p.hp = 58;
    state.radioShown = ['VALE RADIO: "Last storm of the week tonight. Hold the fire. Hold on. — Mara"'];
    state.log = ['STORM: rain hammers the Vale. Warmth is falling fast!', 'You drink from the river — raw.'];
    state.decisionLine = 'STORM: rest in the shelter, or forage in the rain?';
  }
}
