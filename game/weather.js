// EMBERFALL VALE — weather and the day-night cycle.
// Day is safe for gathering; night is dark and the wolves come out.
// Storms roll in on later days and drain Warmth fast.
import { CONFIG } from './config.js';
import { spawnWolves } from './threats.js';
import { addLog } from './player.js';

export function createWeather() {
  return { rain: 0, storm: false, stormTimer: 0, drops: [], lightning: 0 };
}

export function updateWeather(state, dt) {
  const w = state.weather;
  // Storms: day 2 onward, a chance each morning; day 6 always storms at night.
  if (state.day >= 2 && !w.storm && state.clockHour >= 10 && state.clockHour < 11) {
    if (Math.random() < dt * 0.02 || (state.day === 6 && state.clockHour >= 18)) {
      startStorm(state);
    }
  }
  if (w.storm) {
    w.stormTimer -= dt;
    w.rain = Math.min(1, w.rain + dt * 0.5);
    if (w.stormTimer <= 0) endStorm(state);
    if (Math.random() < dt * 0.25) w.lightning = 0.12;
    for (let i = 0; i < 3; i++) {
      w.drops.push({
        x: state.camera.x + Math.random() * 1280,
        y: state.camera.y - 20,
        vx: -60, vy: 700 + Math.random() * 200,
      });
    }
  } else {
    w.rain = Math.max(0, w.rain - dt * 0.3);
  }
  w.lightning = Math.max(0, w.lightning - dt);
  for (const d of w.drops) { d.x += d.vx * dt; d.y += d.vy * dt; }
  w.drops = w.drops.filter((d) => d.y < state.camera.y + 820);
}

function startStorm(state) {
  state.weather.storm = true;
  state.weather.stormTimer = 40 + Math.random() * 30;
  addLog(state, 'STORM: rain hammers the Vale. Warmth is falling fast — get to shelter or a fire!');
  state.audio.play('storm');
}

function endStorm(state) {
  state.weather.storm = false;
  state.weather.rain = 0;
  addLog(state, 'The storm passes. Steam rises off the pines.');
  if (state.player.hp > 80 && state.isNight) state.flags.survivedStorm = true;
}

// Advance the clock; returns true when a new day begins.
export function advanceClock(state, dt) {
  state.clockSec += dt;
  const hoursPerDay = 24;
  const secPerHour = CONFIG.dayLengthSec / hoursPerDay;
  state.clockHour = (CONFIG.startHour + state.clockSec / secPerHour) % 24;
  const wasNight = state.isNight;
  state.isNight = state.clockHour >= CONFIG.nightStartHour || state.clockHour < CONFIG.nightEndHour;
  if (state.isNight && !wasNight) {
    addLog(state, 'Night ' + state.day + ' falls. The wolves are out — stay near the fire.');
    state.audio.play('night');
    spawnWolves(state, 2 + Math.min(2, state.day - 1));
  }
  if (!state.isNight && wasNight) {
    addLog(state, 'Dawn of Day ' + (state.day + 1) + '. You survived the night.');
    state.day += 1;
    state.clockSec = 0;
    state.clockHour = CONFIG.nightEndHour;
    return true;
  }
  return false;
}

// 0 = noon brightness, 1 = pitch night. Used by the renderer for the light overlay.
export function darkness(state) {
  const h = state.clockHour;
  let d;
  if (h >= 7 && h < 17) d = 0.08;
  else if (h >= 17 && h < 20) d = 0.08 + ((h - 17) / 3) * 0.55; // dusk
  else if (h >= 20 || h < 5) d = 0.78;
  else d = 0.78 - ((h - 5) / 2) * 0.7; // dawn
  if (state.weather.storm) d = Math.min(0.92, d + 0.25); // storm clouds darken the vale
  return d;
}

export function skyColor(state) {
  const h = state.clockHour;
  if (state.weather.storm) return (h >= 20 || h < 5) ? '#141a2e' : '#46536a'; // storm grey, never dusk orange
  if (h >= 7 && h < 17) return '#9ec98a';
  if (h >= 17 && h < 20) return '#e08a4e';
  if (h >= 20 || h < 5) return '#1c2b4a';
  return '#7d9bb5';
}
