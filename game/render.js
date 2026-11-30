// EMBERFALL VALE — rendering: canvas world, day-night light, weather, and the HUD.
// The HUD is drawn in the same wood-and-leather art as the world, and stays readable
// when the screenshot is shrunk to 768x480.
import { CONFIG, RECIPES, ITEM_NAMES } from './config.js';
import { darkness, skyColor } from './weather.js';
import { inRiver } from './world.js';
import { canAfford, costText } from './craft.js';

const GAUGE_COLORS = {
  hp: '#e0524d', hunger: '#f0a13c', thirst: '#4da3e0',
  warmth: '#e06a2c', energy: '#7bc96f',
};

export function render(state, ctx) {
  const W = CONFIG.viewWidth, H = CONFIG.viewHeight;
  const cam = state.camera;
  state._labels = []; // label placement registry, reset every frame
  ctx.save();
  ctx.fillStyle = skyColor(state);
  ctx.fillRect(0, 0, W, H);
  drawGround(ctx, state, cam);
  drawRiver(ctx, state, cam);
  drawStructures(ctx, state, cam);
  drawFlora(ctx, state, cam);
  drawAnimals(ctx, state, cam);
  drawPlayer(ctx, state, cam);
  drawParticles(ctx, state, cam);
  drawLighting(ctx, state, cam);
  drawRain(ctx, state, cam);
  ctx.restore();
  drawHUD(ctx, state);
  drawFloaters(ctx, state);
}

// Labels share one placement registry per frame: a later label shifts up until
// it clears every label already placed, so DEER / WOLF / fire labels never stack.
function placeLabel(ctx, state, text, x, y) {
  const w = ctx.measureText(text).width;
  const h = 14;
  const placed = state._labels || (state._labels = []);
  let yy = y;
  for (let guard = 0; guard < 4; guard++) {
    const hit = placed.some((r) => x < r.x + r.w + 4 && x + w + 4 > r.x && yy - h < r.y + 2 && yy + 2 > r.y - h);
    if (!hit) break;
    yy -= 16;
  }
  placed.push({ x, y: yy, w, h });
  ctx.fillText(text, x, yy);
}

function drawGround(ctx, state, cam) {
  const W = CONFIG.viewWidth, H = CONFIG.viewHeight;
  const night = state.isNight;
  ctx.fillStyle = night ? '#2c3d2a' : '#5d8a4a';
  ctx.fillRect(0, 0, W, H);
  // Grass tufts, deterministic by grid so they do not flicker.
  ctx.fillStyle = night ? '#243522' : '#4e7a3e';
  for (let gx = Math.floor(cam.x / 46); gx < (cam.x + W) / 46; gx++) {
    for (let gy = Math.floor(cam.y / 46); gy < (cam.y + H) / 46; gy++) {
      const h = ((gx * 73856093) ^ (gy * 19349663)) >>> 0;
      if (h % 3 === 0) {
        const x = gx * 46 + (h % 30) - cam.x;
        const y = gy * 46 + ((h >> 5) % 30) - cam.y;
        ctx.fillRect(x, y, 3, 7);
      }
    }
  }
  // The clearing: a soft sunlit patch around the start, fading out at the edges.
  const c = state.world.clearing;
  const grad = ctx.createRadialGradient(c.x - cam.x, c.y - cam.y, 20, c.x - cam.x, c.y - cam.y, 170);
  grad.addColorStop(0, night ? 'rgba(58,80,52,0.9)' : 'rgba(122,168,94,0.9)');
  grad.addColorStop(1, 'rgba(122,168,94,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(c.x - cam.x, c.y - cam.y, 170, 130, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawRiver(ctx, state, cam) {
  const W = CONFIG.viewWidth;
  const night = state.isNight;
  ctx.fillStyle = night ? '#1d3a55' : '#4d9ec9';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let y = 0; y <= 800; y += 40) {
    const cx = state.world.river.x + Math.sin((cam.y + y) / 420) * state.world.river.bend - cam.x;
    ctx.lineTo(cx - state.world.river.width / 2, y);
  }
  for (let y = 800; y >= 0; y -= 40) {
    const cx = state.world.river.x + Math.sin((cam.y + y) / 420) * state.world.river.bend - cam.x;
    ctx.lineTo(cx + state.world.river.width / 2, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = 0; y <= 800; y += 40) {
    const cx = state.world.river.x + Math.sin((cam.y + y) / 420) * state.world.river.bend - cam.x;
    if (y === 0) ctx.moveTo(cx, y); else ctx.lineTo(cx, y);
  }
  ctx.stroke();
  const riverLabelX = state.world.river.x - cam.x;
  if (riverLabelX > -40 && riverLabelX < CONFIG.viewWidth + 40) {
    ctx.fillStyle = '#e8f4ff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('RIVER — press E to drink (raw) / boil at a fire', riverLabelX - 60, 30);
  }
}

function drawStructures(ctx, state, cam) {
  for (const s of state.world.shelters) drawShelter(ctx, s.x - cam.x, s.y - cam.y, state);
  for (const t of state.world.tents) drawTent(ctx, t.x - cam.x, t.y - cam.y);
  for (const f of state.world.fires) drawFire(ctx, f.x - cam.x, f.y - cam.y, state);
  for (const s of state.world.smokers) drawSmoker(ctx, s.x - cam.x, s.y - cam.y);
  for (const sn of state.world.snares) {
    ctx.strokeStyle = sn.armed ? '#d8c49a' : '#8a7a5a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sn.x - cam.x, sn.y - cam.y, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sn.x - cam.x - 12, sn.y - cam.y); ctx.lineTo(sn.x - cam.x + 12, sn.y - cam.y); ctx.stroke();
  }
}

function drawShelter(ctx, x, y, state) {
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(x - 46, y - 30, 92, 46);
  ctx.fillStyle = '#8a5f3a';
  ctx.beginPath(); ctx.moveTo(x - 52, y - 28); ctx.lineTo(x, y - 62); ctx.lineTo(x + 52, y - 28); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d2b1a';
  ctx.fillRect(x - 12, y - 28, 24, 28);
  ctx.fillStyle = '#e8d9b0';
  ctx.font = 'bold 12px sans-serif';
  placeLabel(ctx, state, 'SHELTER', x - 26, y - 66);
}

function drawTent(ctx, x, y) {
  ctx.fillStyle = '#a8875a';
  ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.lineTo(x, y - 34); ctx.lineTo(x + 30, y); ctx.closePath(); ctx.fill();
}

function drawFire(ctx, x, y, state) {
  const flick = Math.sin(state.elapsed * 9) * 3;
  ctx.fillStyle = '#5a5a5a';
  ctx.beginPath(); ctx.arc(x, y + 8, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a8a8a';
  ctx.beginPath(); ctx.arc(x - 8, y + 4, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 9, y + 5, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff7a2c';
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 6);
  ctx.quadraticCurveTo(x - 14, y - 18 - flick, x, y - 26 - flick);
  ctx.quadraticCurveTo(x + 14, y - 18 - flick, x + 10, y + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 4);
  ctx.quadraticCurveTo(x - 7, y - 10, x, y - 16);
  ctx.quadraticCurveTo(x + 7, y - 10, x + 5, y + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8d9b0';
  ctx.font = 'bold 12px sans-serif';
  placeLabel(ctx, state, 'CAMPFIRE — warm + light + cook (F)', x - 78, y + 30);
}

function drawSmoker(ctx, x, y) {
  ctx.fillStyle = '#7a6a55';
  ctx.fillRect(x - 16, y - 22, 32, 26);
  ctx.fillStyle = '#9a8a70';
  ctx.fillRect(x - 20, y - 26, 40, 6);
}

function drawFlora(ctx, state, cam) {
  for (const s of state.world.stumps) {
    ctx.fillStyle = '#7a5a38';
    ctx.beginPath(); ctx.arc(s.x - cam.x, s.y - cam.y, 10, 0, Math.PI * 2); ctx.fill();
  }
  for (const r of state.world.rocks) {
    ctx.fillStyle = '#8d9299';
    ctx.beginPath(); ctx.arc(r.x - cam.x, r.y - cam.y, r.size / 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a9adb3';
    ctx.beginPath(); ctx.arc(r.x - cam.x - 3, r.y - cam.y - 4, r.size / 4, 0, Math.PI * 2); ctx.fill();
  }
  for (const b of state.world.bushes) {
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath(); ctx.arc(b.x - cam.x, b.y - cam.y, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d94f6a';
    for (let i = 0; i < b.berries; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(b.x - cam.x + Math.cos(a) * 10, b.y - cam.y + Math.sin(a) * 8, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const h of state.world.herbs) {
    // A sprout with leaves and a tiny white flower — reads as a plant, never a "V".
    const x = h.x - cam.x, y = h.y - cam.y;
    ctx.strokeStyle = '#3f7a34';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 12); ctx.stroke();
    ctx.fillStyle = '#5fae4a';
    ctx.beginPath(); ctx.ellipse(x - 4, y - 8, 4, 2.5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 4, y - 9, 4, 2.5, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y - 14, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const t of state.world.trees) {
    const x = t.x - cam.x, y = t.y - cam.y;
    const sway = Math.sin(state.elapsed * 1.2 + t.sway) * 2;
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(x - 4, y - 8, 8, 22);
    ctx.fillStyle = t.kind === 'birch' ? '#7fae62' : '#2e6b34';
    ctx.beginPath();
    ctx.moveTo(x + sway - 26, y - 6);
    ctx.lineTo(x + sway, y - 62);
    ctx.lineTo(x + sway + 26, y - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = t.kind === 'birch' ? '#6a9a52' : '#26592c';
    ctx.beginPath();
    ctx.moveTo(x + sway - 20, y - 26);
    ctx.lineTo(x + sway, y - 76);
    ctx.lineTo(x + sway + 20, y - 26);
    ctx.closePath(); ctx.fill();
    if (t.hp < t.maxHp) {
      ctx.fillStyle = '#3d2b1a';
      ctx.fillRect(x - 14, y - 84, 28, 5);
      ctx.fillStyle = '#ffd23c';
      ctx.fillRect(x - 14, y - 84, 28 * (t.hp / t.maxHp), 5);
    }
  }
}

function drawAnimals(ctx, state, cam) {
  for (const r of state.world.rabbits) {
    const x = r.x - cam.x, y = r.y - cam.y;
    ctx.fillStyle = '#b08954';
    ctx.beginPath(); ctx.ellipse(x, y, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 8, y - 4, 5, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x + 5, y - 14, 2.5, 10);
    ctx.fillRect(x + 9, y - 14, 2.5, 10);
  }
  for (const d of state.world.deer) {
    const x = d.x - cam.x, y = d.y - cam.y;
    // Deer: big tawny body, head with branching antlers — never a floating "V".
    ctx.fillStyle = '#8a6a42';
    ctx.beginPath(); ctx.ellipse(x, y, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 18, y + 8, 5, 14);
    ctx.fillRect(x + 13, y + 8, 5, 14);
    ctx.beginPath(); ctx.arc(x + 22, y - 10, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d8c49a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 20, y - 16); ctx.lineTo(x + 16, y - 32); ctx.lineTo(x + 11, y - 28);
    ctx.moveTo(x + 20, y - 16); ctx.lineTo(x + 16, y - 32); ctx.lineTo(x + 21, y - 28);
    ctx.moveTo(x + 25, y - 16); ctx.lineTo(x + 28, y - 32); ctx.lineTo(x + 24, y - 27);
    ctx.moveTo(x + 25, y - 16); ctx.lineTo(x + 28, y - 32); ctx.lineTo(x + 32, y - 28);
    ctx.stroke();
    ctx.fillStyle = '#e8d9b0';
    ctx.font = 'bold 11px sans-serif';
    placeLabel(ctx, state, 'DEER', x - 12, y - 36);
  }
  for (const w of state.world.wolves) {
    const x = w.x - cam.x, y = w.y - cam.y;
    ctx.fillStyle = '#6e7680';
    ctx.fillRect(x - 18, y - 8, 36, 14);
    ctx.fillRect(x - 18, y + 6, 5, 12);
    ctx.fillRect(x + 13, y + 6, 5, 12);
    ctx.beginPath(); ctx.arc(x + 20, y - 10, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 14, y - 16); ctx.lineTo(x + 12, y - 26); ctx.lineTo(x + 18, y - 18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 22, y - 16); ctx.lineTo(x + 22, y - 26); ctx.lineTo(x + 26, y - 18); ctx.closePath(); ctx.fill();
    // Eyes: two glowing dots at night so the threat reads in the dark.
    if (state.isNight) {
      ctx.fillStyle = 'rgba(255,60,40,0.35)';
      ctx.beginPath(); ctx.arc(x + 20, y - 12, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff5040';
      ctx.beginPath(); ctx.arc(x + 17, y - 12, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 24, y - 12, 2.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath(); ctx.arc(x + 22, y - 12, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#e8d9b0';
    ctx.font = 'bold 12px sans-serif';
    placeLabel(ctx, state, 'WOLF', x - 16, y - 30);
    if (w.hp < 30) {
      ctx.fillStyle = '#3d2b1a'; ctx.fillRect(x - 16, y - 40, 32, 4);
      ctx.fillStyle = '#e0524d'; ctx.fillRect(x - 16, y - 40, 32 * (w.hp / 30), 4);
    }
  }
}

function drawPlayer(ctx, state, cam) {
  const p = state.player;
  const x = p.x - cam.x, y = p.y - cam.y;
  if (p.hurtFlash > 0) {
    ctx.fillStyle = 'rgba(255,60,40,' + (p.hurtFlash * 0.25) + ')';
    ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y + 16, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak body
  ctx.fillStyle = p.sleeping ? '#5a4a7a' : '#7a4a2f';
  ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.fill();
  // Head + hood
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath(); ctx.arc(x, y - 4, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath(); ctx.arc(x, y - 7, 9, Math.PI, 0); ctx.fill();
  // Spear in hand
  if (p.hasSpear) {
    ctx.strokeStyle = '#c8a06a';
    ctx.lineWidth = 3;
    const a = p.attackTimer > 0 ? -0.9 : 0.5;
    ctx.beginPath();
    ctx.moveTo(x + p.facing * 10, y);
    ctx.lineTo(x + p.facing * 10 + Math.cos(a) * 26, y - 14 + Math.sin(a) * 26);
    ctx.stroke();
  }
  // Torch glow handled by lighting; draw the flame
  if (p.torchLit) {
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath(); ctx.arc(x - p.facing * 16, y - 10, 6, 0, Math.PI * 2); ctx.fill();
  }
  if (p.dodgeTimer > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('YOU', x - 12, y - 26);
}

function drawParticles(ctx, state, cam) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life * 2);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - cam.x, pt.y - cam.y, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, state, cam) {
  const dark = darkness(state);
  if (dark < 0.05 && !state.weather.storm) return;
  ctx.fillStyle = 'rgba(8,14,38,' + (dark * 0.85) + ')';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  // Punch light holes with additive glow around fires and the torch.
  ctx.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, alpha) => {
    const g = ctx.createRadialGradient(x, y, 8, x, y, r);
    g.addColorStop(0, 'rgba(255,180,80,' + alpha + ')');
    g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const f of state.world.fires) glow(f.x - cam.x, f.y - cam.y, CONFIG.fireLightRadius, 0.55);
  if (state.player.torchLit) glow(state.player.x - cam.x, state.player.y - cam.y, 150, 0.4);
  ctx.globalCompositeOperation = 'source-over';
  if (state.weather.lightning > 0) {
    ctx.fillStyle = 'rgba(220,230,255,' + state.weather.lightning * 2 + ')';
    ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  }
}

function drawRain(ctx, state, cam) {
  if (state.weather.rain <= 0) return;
  const storm = state.weather.storm;
  ctx.strokeStyle = storm ? 'rgba(180,200,230,0.75)' : 'rgba(180,200,230,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const d of state.weather.drops) {
    ctx.moveTo(d.x - cam.x, d.y - cam.y);
    ctx.lineTo(d.x - cam.x - 4, d.y - cam.y + (storm ? 24 : 16));
  }
  ctx.stroke();
}

function drawFloaters(ctx, state) {
  ctx.font = 'bold 15px sans-serif';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - state.camera.x, f.y - state.camera.y - (1.2 - f.life) * 30);
  }
  ctx.globalAlpha = 1;
}

// ---------------- HUD ----------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(30,22,14,0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#c8a06a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function gauge(ctx, x, y, label, value, color) {
  ctx.fillStyle = '#f0e2c0';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(label, x, y + 11);
  ctx.fillStyle = '#241a10';
  ctx.fillRect(x + 62, y, 130, 14);
  ctx.fillStyle = color;
  ctx.fillRect(x + 62, y, 130 * Math.max(0, value) / 100, 14);
  ctx.strokeStyle = '#c8a06a';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 62, y, 130, 14);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(Math.round(value) + '', x + 196, y + 11);
}

function drawHUD(ctx, state) {
  const W = CONFIG.viewWidth;
  const p = state.player;
  // Top-left: 5 gauges
  panel(ctx, 12, 12, 268, 122);
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('EMBERFALL VALE', 22, 30);
  gauge(ctx, 22, 38, 'Health', p.hp, GAUGE_COLORS.hp);
  gauge(ctx, 22, 58, 'Hunger', p.hunger, GAUGE_COLORS.hunger);
  gauge(ctx, 22, 78, 'Thirst', p.thirst, GAUGE_COLORS.thirst);
  gauge(ctx, 22, 98, 'Warmth', p.warmth, GAUGE_COLORS.warmth);
  gauge(ctx, 22, 118, 'Energy', p.energy, GAUGE_COLORS.energy);

  // Top-right: day, clock, weather
  const hh = Math.floor(state.clockHour);
  const mm = Math.floor((state.clockHour - hh) * 60);
  const clockText = 'Day ' + state.day + ' — ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + (state.isNight ? '  NIGHT' : '  DAY');
  const weatherText = state.weather.storm ? 'STORM RAIN' : state.weather.rain > 0.2 ? 'RAIN' : 'CLEAR';
  panel(ctx, W - 232, 12, 220, 80);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(clockText, W - 222, 34);
  ctx.fillStyle = state.weather.storm ? '#ff9a3c' : '#9fd8ff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('Weather: ' + weatherText, W - 222, 56);
  ctx.fillStyle = '#f0e2c0';
  ctx.font = '12px sans-serif';
  ctx.fillText('Survive 7 days', W - 222, 76);

  // Right: mission checklist
  panel(ctx, W - 288, 100, 276, 168);
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('SURVIVE 7 DAYS — MISSIONS', W - 278, 120);
  ctx.font = '12px sans-serif';
  let my = 138;
  for (const m of state.missions) {
    const done = m.done(state);
    ctx.fillStyle = done ? '#7bc96f' : '#f0e2c0';
    ctx.fillText((done ? '✓ ' : '○ ') + m.text, W - 278, my);
    my += 20;
  }

  // Bottom-left: Vale Radio + event log (wrapped to the panel; hidden while crafting)
  if (!state.craftingOpen) {
  panel(ctx, 12, 620, 420, 168);
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('VALE RADIO', 22, 640);
  ctx.font = '12px sans-serif';
  let ly = 658;
  const wrapLines = (text, maxW) => {
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  };
  for (const line of state.radioShown.slice(-2)) {
    for (const wl of wrapLines(line, 396)) { ctx.fillStyle = '#9fd8ff'; ctx.fillText(wl, 22, ly); ly += 17; }
  }
  for (const line of state.log.slice(0, 3)) {
    for (const wl of wrapLines('• ' + line, 396)) { ctx.fillStyle = '#f0e2c0'; ctx.fillText(wl, 22, ly); ly += 17; }
  }
  }

  // Bottom-center: hotbar inventory (5 slots) — short names so nothing overlaps
  const items = [['wood', 'Wood'], ['stone', 'Stone'], ['fiber', 'Fiber'], ['berry', 'Berry'], ['herb', 'Herb'], ['meat', 'Meat'], ['cooked', 'Cooked'], ['water', 'Water']];
  const slotW = 86;
  const totalW = items.length * slotW;
  const sx = (W - totalW) / 2;
  panel(ctx, sx - 8, 736, totalW + 16, 52);
  items.forEach(([item, label], i) => {
    const x = sx + i * slotW;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 742, 80, 40);
    ctx.strokeStyle = '#c8a06a';
    ctx.strokeRect(x, 742, 80, 40);
    ctx.fillStyle = '#f0e2c0';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(label + ': ' + (state.inv[item] || 0), x + 6, 758);
    ctx.fillStyle = '#c8c8c8';
    ctx.font = '11px sans-serif';
    const hint = { berry: '[1] eat', meat: '[2] eat', cooked: '[3] eat', water: '[4] drink' }[item] || '';
    ctx.fillText(hint, x + 6, 774);
  });

  // Controls line — above the radio panel, clear of the hotbar (hidden while crafting)
  if (!state.craftingOpen) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(12, 596, 560, 18);
    ctx.fillStyle = '#fff';
    ctx.font = '12px sans-serif';
    ctx.fillText('WASD move · Click chop/mine/pick/hunt · E drink/interact · C craft · F cook · Space dodge · 1-4 eat/drink', 16, 610);
  }

  // Decision line: the costly choice, always visible (hidden while crafting)
  const decision = state.decisionLine;
  if (decision && !state.craftingOpen) {
    ctx.font = 'bold 15px sans-serif';
    const dw = ctx.measureText(decision).width + 24;
    ctx.fillStyle = 'rgba(30,22,14,0.85)';
    ctx.fillRect((W - dw) / 2, 150, dw, 30);
    ctx.strokeStyle = '#ffd23c';
    ctx.strokeRect((W - dw) / 2, 150, dw, 30);
    ctx.fillStyle = '#ffd23c';
    ctx.fillText(decision, (W - dw) / 2 + 12, 170);
  }

  // Threat banner: wolves close at night — the danger reads as a number, not a mood.
  const nearWolf = state.isNight && state.world.wolves.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < 520);
  if (nearWolf && !state.craftingOpen) {
    ctx.font = 'bold 15px sans-serif';
    const warn = 'WOLVES NEAR — stay by the fire!';
    const ww = ctx.measureText(warn).width + 24;
    ctx.fillStyle = 'rgba(60,10,8,0.88)';
    ctx.fillRect((W - ww) / 2, 188, ww, 30);
    ctx.strokeStyle = '#ff5040';
    ctx.strokeRect((W - ww) / 2, 188, ww, 30);
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText(warn, (W - ww) / 2 + 12, 208);
  }

  if (state.craftingOpen) drawCrafting(ctx, state);
  if (p.dead) {
    ctx.fillStyle = 'rgba(10,6,4,0.8)';
    ctx.fillRect(0, 0, W, CONFIG.viewHeight);
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('THE VALE CLAIMS YOU', W / 2 - 250, 380);
    ctx.fillStyle = '#f0e2c0';
    ctx.font = '18px sans-serif';
    ctx.fillText('You survived ' + (state.day - 1) + ' days. Press R to try again.', W / 2 - 190, 420);
  }
  if (state.showTitle) {
    ctx.fillStyle = 'rgba(10,6,4,0.72)';
    ctx.fillRect(0, 0, W, CONFIG.viewHeight);
    ctx.fillStyle = '#ffd23c';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('EMBERFALL VALE', W / 2 - 260, 300);
    ctx.fillStyle = '#f0e2c0';
    ctx.font = '20px sans-serif';
    ctx.fillText('Survive 7 days — 5 gauges · 12 crafts · day-night wolves · storm weather', W / 2 - 330, 340);
    ctx.fillStyle = '#fff';
    ctx.font = '16px sans-serif';
    ctx.fillText('Click anywhere to begin — WASD to move, click to gather', W / 2 - 230, 380);
  }
}

function drawCrafting(ctx, state) {
  const W = CONFIG.viewWidth;
  panel(ctx, W / 2 - 330, 100, 660, 560);
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('CRAFTING — every craft is a trade-off', W / 2 - 300, 132);
  ctx.fillStyle = '#f0e2c0';
  ctx.font = '13px sans-serif';
  ctx.fillText('Wood burns for warmth — or becomes a shelter. Berries feed you now — or become medicine.', W / 2 - 300, 154);
  let y = 186;
  RECIPES.forEach((r, i) => {
    const afford = canAfford(state, r);
    ctx.fillStyle = afford ? 'rgba(123,201,111,0.15)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(W / 2 - 310, y - 16, 620, 34);
    ctx.fillStyle = afford ? '#b8f0a0' : '#c8a06a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText((i + 1) + '. ' + r.name, W / 2 - 300, y + 4);
    ctx.fillStyle = '#f0e2c0';
    ctx.font = '13px sans-serif';
    ctx.fillText(r.desc, W / 2 - 300, y + 20);
    ctx.fillStyle = afford ? '#ffd23c' : '#ff8a7a';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(costText(r), W / 2 + 180, y + 4);
    y += 36;
  });
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('Click a recipe to craft · C to close', W / 2 - 300, 642);
}
