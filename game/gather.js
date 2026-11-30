// EMBERFALL VALE — gathering: chop trees, mine stone, pick berries and herbs,
// drink from the river, hunt rabbits. Every pickup reads instantly (+1 floater + sound).
import { CONFIG } from './config.js';
import { inRiver, nearFire } from './world.js';
import { addLog, spawnFloater } from './player.js';

function nearest(list, x, y, range) {
  let best = null, bestD = range;
  for (const o of list) {
    const d = Math.hypot(o.x - x, o.y - y);
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}

export function gatherAt(state, wx, wy) {
  const p = state.player;
  if (p.dead || p.sleeping) return;
  const range = CONFIG.gatherRange;
  const tree = nearest(state.world.trees, wx, wy, range);
  const rock = nearest(state.world.rocks, wx, wy, range);
  const bush = nearest(state.world.bushes, wx, wy, range);
  const herb = nearest(state.world.herbs, wx, wy, range);
  const rabbit = nearest(state.world.rabbits, wx, wy, range);
  const deer = nearest(state.world.deer, wx, wy, range);
  const wolf = nearest(state.world.wolves, wx, wy, range + 20);

  // Attacking a wolf with the spear is a gather click too.
  if (wolf && p.hasSpear) { attackWolf(state, wolf); return; }
  if (wolf && !p.hasSpear) { addLog(state, 'A wolf! You have no spear — run to the fire, or dodge (Space).'); state.audio.play('wolf'); return; }

  const cands = [];
  if (tree) cands.push({ d: Math.hypot(tree.x - p.x, tree.y - p.y), kind: 'tree', o: tree });
  if (rock) cands.push({ d: Math.hypot(rock.x - p.x, rock.y - p.y), kind: 'rock', o: rock });
  if (bush) cands.push({ d: Math.hypot(bush.x - p.x, bush.y - p.y), kind: 'bush', o: bush });
  if (herb) cands.push({ d: Math.hypot(herb.x - p.x, herb.y - p.y), kind: 'herb', o: herb });
  if (rabbit) cands.push({ d: Math.hypot(rabbit.x - p.x, rabbit.y - p.y), kind: 'rabbit', o: rabbit });
  if (deer) cands.push({ d: Math.hypot(deer.x - p.x, deer.y - p.y), kind: 'deer', o: deer });
  if (cands.length === 0) {
    if (inRiver(state.world, wx, wy)) { drinkRiver(state); return; }
    return;
  }
  cands.sort((a, b) => a.d - b.d);
  const target = cands[0];
  p.attackTimer = 0.28;
  p.attackCooldown = 0.32;
  if (target.kind === 'tree') chopTree(state, target.o);
  else if (target.kind === 'rock') mineRock(state, target.o);
  else if (target.kind === 'bush') pickBush(state, target.o);
  else if (target.kind === 'herb') pickHerb(state, target.o);
  else if (target.kind === 'rabbit') huntAnimal(state, target.o, 'rabbit');
  else if (target.kind === 'deer') huntAnimal(state, target.o, 'deer');
}

function chopTree(state, tree) {
  const hits = state.player.hasAxe ? 2 : CONFIG.chopHitsTree;
  tree.hp -= 1;
  state.audio.play('chop');
  burst(state, tree.x, tree.y - 20, '#c89b5a', 5);
  if (tree.hp <= 0) {
    state.world.trees = state.world.trees.filter((t) => t !== tree);
    state.world.stumps.push({ x: tree.x, y: tree.y });
    give(state, 'wood', 3);
    addLog(state, 'Pine felled: +3 Wood. The Vale thins a little.');
  } else {
    give(state, 'wood', 1);
    spawnFloater(state, tree.x, tree.y - 46, 'chop ' + (hits - tree.hp) + '/' + hits, '#e8d9b0');
  }
}

function mineRock(state, rock) {
  const hits = state.player.hasPick ? 2 : CONFIG.mineHitsRock;
  rock.hp -= 1;
  state.audio.play('mine');
  burst(state, rock.x, rock.y - 10, '#9aa0a8', 5);
  if (rock.hp <= 0) {
    state.world.rocks = state.world.rocks.filter((r) => r !== rock);
    give(state, 'stone', 3);
    addLog(state, 'Rock broken: +3 Stone.');
  } else {
    give(state, 'stone', 1);
    spawnFloater(state, rock.x, rock.y - 30, 'mine ' + (hits - rock.hp) + '/' + hits, '#d7dbe0');
  }
}

function pickBush(state, bush) {
  bush.berries -= 1;
  state.audio.play('pickup');
  give(state, 'berry', 1);
  burst(state, bush.x, bush.y - 12, '#d94f6a', 4);
  if (bush.berries <= 0) state.world.bushes = state.world.bushes.filter((b) => b !== bush);
  else addLog(state, 'Berry picked. ' + bush.berries + ' left on this bush.');
}

function pickHerb(state, herb) {
  state.world.herbs = state.world.herbs.filter((h) => h !== herb);
  state.audio.play('pickup');
  give(state, 'herb', 1);
  addLog(state, 'Herb picked. Two herbs + one berry make medicine.');
}

function huntAnimal(state, animal, kind) {
  animal.hp -= state.player.hasSpear ? CONFIG.spearDamage : 4;
  state.audio.play('hit');
  burst(state, animal.x, animal.y - 10, '#e8c9a0', 6);
  animal.state = 'flee';
  animal.timer = 2.5;
  const dx = animal.x - state.player.x, dy = animal.y - state.player.y;
  const l = Math.hypot(dx, dy) || 1;
  animal.fleeX = dx / l; animal.fleeY = dy / l;
  if (animal.hp <= 0) {
    if (kind === 'rabbit') {
      state.world.rabbits = state.world.rabbits.filter((r) => r !== animal);
      give(state, 'meat', 1);
      addLog(state, 'Rabbit caught: +1 Raw Meat. Cook it at a fire.');
    } else {
      state.world.deer = state.world.deer.filter((r) => r !== animal);
      give(state, 'meat', 3);
      addLog(state, 'Deer taken: +3 Raw Meat. The herd will remember.');
    }
  }
}

function attackWolf(state, wolf) {
  if (state.player.attackCooldown > 0) return;
  state.player.attackTimer = 0.3;
  state.player.attackCooldown = 0.45;
  wolf.hp -= CONFIG.spearDamage;
  state.audio.play('hit');
  burst(state, wolf.x, wolf.y - 12, '#ff8a7a', 8);
  spawnFloater(state, wolf.x, wolf.y - 30, '-' + CONFIG.spearDamage, '#ffb0a0');
  wolf.state = 'flee';
  wolf.timer = 2;
  if (wolf.hp <= 0) {
    state.world.wolves = state.world.wolves.filter((w) => w !== wolf);
    state.flags.wolfRepelled = true;
    give(state, 'meat', 1);
    addLog(state, 'Wolf driven off! +1 Raw Meat. The pack keeps its distance… for now.');
  }
}

function drinkRiver(state) {
  const p = state.player;
  if (p.thirst >= 99) { addLog(state, 'You are not thirsty.'); return; }
  state.audio.play('drink');
  p.thirst = Math.min(100, p.thirst + 18);
  p.hp = Math.max(0, p.hp - 2);
  spawnFloater(state, p.x, p.y - 30, '+18 Thirst (raw)', '#9fd8ff');
  addLog(state, 'You drink from the river — raw. Boil water at a fire to make it safe.');
}

export function cookAtFire(state) {
  const p = state.player;
  const fire = nearFire(state.world, p.x, p.y);
  if (!fire) { addLog(state, 'No fire nearby. Build a campfire first (C to craft).'); return false; }
  if (state.inv.meat <= 0) { addLog(state, 'Nothing to cook. Hunt a rabbit first.'); return false; }
  state.inv.meat--;
  state.inv.cooked = (state.inv.cooked || 0) + 1;
  state.audio.play('cook');
  state.flags.cookedMeal = true;
  spawnFloater(state, p.x, p.y - 30, '+1 Cooked Meat', '#ffc46b');
  addLog(state, 'Meat sizzles over the fire: +1 Cooked Meat. The smell carries — wolves included.');
  return true;
}

export function give(state, item, n) {
  state.inv[item] = (state.inv[item] || 0) + n;
  spawnFloater(state, state.player.x, state.player.y - 30, '+' + n + ' ' + item, '#ffe9a8');
}

export function burst(state, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    state.particles.push({ x, y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 - 30, life: 0.5, color, size: 3 });
  }
}
