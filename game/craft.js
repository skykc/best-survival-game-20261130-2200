// EMBERFALL VALE — crafting: recipes, costs, placement, and what each building does.
// Every craft is a trade-off: wood burned for warmth is wood not spent on a shelter.
import { RECIPES } from './config.js';
import { addLog, spawnFloater } from './player.js';
import { give } from './gather.js';

export function canAfford(state, recipe) {
  for (const [item, cost] of Object.entries(recipe.cost)) {
    if ((state.inv[item] || 0) < cost) return false;
  }
  return true;
}

export function craftRecipe(state, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  if (!canAfford(state, recipe)) {
    addLog(state, 'Not enough for ' + recipe.name + '. Need: ' + costText(recipe) + '.');
    state.audio.play('deny');
    return false;
  }
  for (const [item, cost] of Object.entries(recipe.cost)) state.inv[item] -= cost;

  const p = state.player;
  if (recipe.kind === 'item') {
    if (recipe.id === 'torch') { state.inv.torch = (state.inv.torch || 0) + 1; p.torchLit = true; }
    else if (recipe.id === 'spear') { state.inv.spear = (state.inv.spear || 0) + 1; p.hasSpear = true; }
    else if (recipe.id === 'axe') { state.inv.axe = (state.inv.axe || 0) + 1; p.hasAxe = true; }
    else if (recipe.id === 'pickaxe') { state.inv.pickaxe = (state.inv.pickaxe || 0) + 1; p.hasPick = true; }
    else if (recipe.id === 'medicine') { state.inv.medicine = (state.inv.medicine || 0) + 1; }
    else if (recipe.id === 'bandage') { state.inv.bandage = (state.inv.bandage || 0) + 1; }
    else if (recipe.id === 'waterskin') { state.inv.waterskin = (state.inv.waterskin || 0) + 1; }
    spawnFloater(state, p.x, p.y - 30, 'Crafted: ' + recipe.name, '#b8f0a0');
  } else {
    // Buildings appear beside the player and start working at once.
    const bx = p.x + p.facing * 90, by = p.y + 40;
    if (recipe.id === 'campfire') state.world.fires.push({ x: bx, y: by, fuel: 100 });
    else if (recipe.id === 'shelter') state.world.shelters.push({ x: bx, y: by });
    else if (recipe.id === 'snare') state.world.snares.push({ x: bx, y: by, armed: true, timer: 0 });
    else if (recipe.id === 'tent') state.world.tents.push({ x: bx, y: by });
    else if (recipe.id === 'smoker') state.world.smokers.push({ x: bx, y: by });
    spawnFloater(state, bx, by - 30, 'Built: ' + recipe.name, '#b8f0a0');
  }
  state.audio.play('craft');
  addLog(state, 'Crafted ' + recipe.name + ' — ' + recipe.desc);
  return true;
}

export function costText(recipe) {
  return Object.entries(recipe.cost).map(([item, n]) => n + ' ' + item).join(' + ');
}

// Snares catch rabbits on their own overnight; shelters burn fire fuel.
export function updateBuildings(state, dt) {
  for (const f of state.world.fires) {
    f.fuel = Math.max(0, f.fuel - dt * 0.6);
    if (Math.random() < dt * 8) {
      state.particles.push({
        x: f.x + (Math.random() - 0.5) * 16, y: f.y - 6,
        vx: (Math.random() - 0.5) * 12, vy: -40 - Math.random() * 30,
        life: 0.7, color: Math.random() < 0.5 ? '#ff9a3c' : '#ffd23c', size: 3 + Math.random() * 3,
      });
    }
  }
  for (const snare of state.world.snares) {
    if (!snare.armed) continue;
    snare.timer += dt;
    // A rabbit wanders into an armed snare roughly once a night.
    for (const r of state.world.rabbits) {
      if (Math.hypot(r.x - snare.x, r.y - snare.y) < 26) {
        snare.armed = false;
        state.world.rabbits = state.world.rabbits.filter((x) => x !== r);
        give(state, 'meat', 1);
        state.flags.snareCaught = true;
        addLog(state, 'Your snare caught a rabbit! +1 Raw Meat.');
        state.audio.play('pickup');
        break;
      }
    }
  }
}
