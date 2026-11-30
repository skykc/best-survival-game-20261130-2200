// EMBERFALL VALE — threats and prey: wolves that hunt at night, rabbits and deer
// that graze by day and flee. Wolves keep away from campfire light; a spear drives them off.
import { CONFIG } from './config.js';
import { nearFire } from './world.js';
import { hurtPlayer } from './player.js';

export function spawnWolves(state, count) {
  const p = state.player;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 420 + Math.random() * 220;
    state.world.wolves.push({
      x: p.x + Math.cos(angle) * dist,
      y: p.y + Math.sin(angle) * dist,
      vx: 0, vy: 0, hp: CONFIG.wolfHealth,
      state: 'stalk', timer: 1 + Math.random() * 2,
      attackCooldown: 0, howlTimer: 0,
    });
  }
}

export function updateWolves(state, dt) {
  const p = state.player;
  for (const w of state.world.wolves) {
    w.timer -= dt;
    w.attackCooldown = Math.max(0, w.attackCooldown - dt);
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    const fire = nearFire(state.world, w.x, w.y);

    if (w.state === 'flee') {
      const l = Math.hypot(w.x - p.x, w.y - p.y) || 1;
      w.x += ((w.x - p.x) / l) * CONFIG.wolfSpeed * 1.2 * dt;
      w.y += ((w.y - p.y) / l) * CONFIG.wolfSpeed * 1.2 * dt;
      if (w.timer <= 0) {
        if (d > 700) state.world.wolves = state.world.wolves.filter((x) => x !== w);
        else w.state = 'stalk';
      }
      continue;
    }
    // Firelight repels: a wolf will not cross into a campfire's warm radius.
    if (fire && d < CONFIG.fireWarmRadius + 40) {
      w.state = 'stalk';
      const l = Math.hypot(w.x - p.x, w.y - p.y) || 1;
      w.x += ((w.x - p.x) / l) * CONFIG.wolfSpeed * 0.6 * dt;
      w.y += ((w.y - p.y) / l) * CONFIG.wolfSpeed * 0.6 * dt;
      continue;
    }
    if (state.isNight && d < 520) {
      w.state = 'hunt';
      const l = d || 1;
      w.x += ((p.x - w.x) / l) * CONFIG.wolfSpeed * dt;
      w.y += ((p.y - w.y) / l) * CONFIG.wolfSpeed * dt;
      if (d < CONFIG.wolfAttackRange && w.attackCooldown <= 0) {
        w.attackCooldown = 1.4;
        hurtPlayer(state, CONFIG.wolfDamage, 'A wolf');
      }
    } else {
      w.state = 'stalk';
      // Circle the player at a distance, waiting for dark.
      const l = d || 1;
      const tx = p.x + ((w.x - p.x) / l) * 260;
      const ty = p.y + ((w.y - p.y) / l) * 260;
      w.x += (tx - w.x) * 0.4 * dt;
      w.y += (ty - w.y) * 0.4 * dt;
      if (w.timer <= 0 && Math.random() < 0.3) {
        w.timer = 3;
        state.audio.play('wolf');
      }
    }
  }
}

function updatePrey(state, dt, list, speed, fleeSpeed) {
  const p = state.player;
  for (const a of list) {
    a.timer -= dt;
    const d = Math.hypot(p.x - a.x, p.y - a.y);
    if (a.state === 'flee') {
      a.x += a.fleeX * fleeSpeed * dt;
      a.y += a.fleeY * fleeSpeed * dt;
      if (a.timer <= 0) a.state = 'graze';
    } else if (d < 130) {
      a.state = 'flee';
      a.timer = 2;
      const l = d || 1;
      a.fleeX = (a.x - p.x) / l; a.fleeY = (a.y - p.y) / l;
    } else if (a.timer <= 0) {
      a.timer = 2 + Math.random() * 4;
      const ang = Math.random() * Math.PI * 2;
      a.vx = Math.cos(ang) * speed; a.vy = Math.sin(ang) * speed;
    }
    if (a.state === 'graze') { a.x += a.vx * dt; a.y += a.vy * dt; }
    a.x = Math.max(40, Math.min(CONFIG.worldWidth - 40, a.x));
    a.y = Math.max(40, Math.min(CONFIG.worldHeight - 40, a.y));
  }
}

export function updateAnimals(state, dt) {
  updatePrey(state, dt, state.world.rabbits, 26, 240);
  updatePrey(state, dt, state.world.deer, 20, 300);
  updateWolves(state, dt);
}
