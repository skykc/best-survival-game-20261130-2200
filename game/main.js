// EMBERFALL VALE — game loop, state, missions, Vale Radio, and input wiring.
// One loop: advance clock and weather, move the player, run animals, draw everything.
import { CONFIG, MISSIONS, RADIO_LINES, RECIPES } from './config.js';
import { generateWorld } from './world.js';
import { createPlayer, updatePlayer, eatItem, addLog } from './player.js';
import { gatherAt, cookAtFire } from './gather.js';
import { craftRecipe, updateBuildings } from './craft.js';
import { updateAnimals } from './threats.js';
import { createWeather, updateWeather, advanceClock } from './weather.js';
import { render } from './render.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { setupShot } from './shots.js';

export function createState(seed) {
  const world = generateWorld(seed);
  const state = {
    seed,
    world,
    player: createPlayer(world),
    inv: { wood: 2, stone: 1, fiber: 2, berry: 2, herb: 0, meat: 0, cooked: 0, water: 0 },
    camera: { x: 0, y: 0 },
    weather: createWeather(),
    clockSec: 0,
    clockHour: CONFIG.startHour,
    day: 1,
    isNight: false,
    elapsed: 0,
    log: [],
    radioShown: [],
    radioFired: new Set(),
    floaters: [],
    particles: [],
    missions: MISSIONS,
    flags: { wolfRepelled: false, sleptInShelter: false, snareCaught: false, cookedMeal: false, survivedStorm: false },
    craftingOpen: false,
    showTitle: true,
    decisionLine: 'Wood: burn it for warmth, or save it for a shelter?',
    audio: createAudio(),
    gameOver: false,
  };
  return state;
}

function updateCamera(state) {
  const p = state.player;
  const tx = p.x - CONFIG.viewWidth / 2;
  const ty = p.y - CONFIG.viewHeight / 2;
  state.camera.x += (tx - state.camera.x) * 0.12;
  state.camera.y += (ty - state.camera.y) * 0.12;
  state.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.viewWidth, state.camera.x));
  state.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.viewHeight, state.camera.y));
}

function fireRadio(state) {
  for (const line of RADIO_LINES) {
    const key = line.day + '-' + line.hour;
    if (line.day === state.day && state.clockHour >= line.hour && !state.radioFired.has(key)) {
      state.radioFired.add(key);
      state.radioShown.push(line.text);
      if (state.radioShown.length > 6) state.radioShown.shift();
      state.audio.play('pickup');
    }
  }
}

function updateDecisionLine(state) {
  const p = state.player;
  if (state.weather.storm) state.decisionLine = 'STORM: rest in the shelter, or forage in the rain?';
  else if (state.isNight) state.decisionLine = 'NIGHT: stay by the fire, or risk the dark for rare herbs?';
  else if (p.hunger < 30) state.decisionLine = 'HUNGRY: eat berries now, or save them for medicine?';
  else if (p.thirst < 30) state.decisionLine = 'THIRSTY: drink river water raw, or boil it at a fire?';
  else if (state.inv.wood >= 8) state.decisionLine = 'Wood: burn it for warmth, or save it for a shelter?';
  else state.decisionLine = 'Gather by day — the wolves own the night.';
}

function handleInput(state, input) {
  const p = state.player;
  if (input.craftToggle) { state.craftingOpen = !state.craftingOpen; input.craftToggle = false; }
  if (input.hotbar) {
    const n = input.hotbar;
    if (n === 1) eatItem(state, 'berry');
    else if (n === 2) eatItem(state, 'meat');
    else if (n === 3) eatItem(state, 'cooked');
    else if (n === 4) eatItem(state, 'water');
    input.hotbar = 0;
  }
  if (input.interact) {
    input.interact = false;
    if (state.world.shelters.length > 0 && Math.hypot(p.x - state.world.shelters[0].x, p.y - state.world.shelters[0].y) < 70) {
      p.sleeping = !p.sleeping;
      if (p.sleeping) { state.flags.sleptInShelter = true; addLog(state, 'You sleep in the shelter. Energy and Health recover…'); }
      else addLog(state, 'You wake up.');
    } else {
      cookAtFire(state);
    }
  }
  if (input.clicked) {
    input.clicked = false;
    if (state.showTitle) { state.showTitle = false; state.audio.unlock(); return; }
    // Clicks inside the crafting panel craft a recipe.
    if (state.craftingOpen) {
      const W = CONFIG.viewWidth;
      const cx = input.clickX, cy = input.clickY;
      const rowY = 186;
      let crafted = false;
      for (let i = 0; i < RECIPES.length; i++) {
        if (cy >= rowY + i * 36 - 16 && cy < rowY + i * 36 + 18 && cx > W / 2 - 310 && cx < W / 2 + 310) {
          craftRecipe(state, RECIPES[i].id);
          crafted = true;
          break;
        }
      }
      if (!crafted) state.craftingOpen = false;
      return;
    }
    // World click: gather / attack at that point.
    const wx = input.clickX + state.camera.x;
    const wy = input.clickY + state.camera.y;
    gatherAt(state, wx, wy);
  }
}

function step(state, input, dt) {
  state.elapsed += dt;
  if (!state.showTitle && !state.player.dead) {
    advanceClock(state, dt);
    updateWeather(state, dt);
    updatePlayer(state, dt, input);
    updateAnimals(state, dt);
    updateBuildings(state, dt);
    fireRadio(state);
    updateDecisionLine(state);
  }
  for (const f of state.floaters) { f.life -= dt; f.y -= 12 * dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const pt of state.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  updateCamera(state);
}

export function startGame() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 7);
  const canvas = document.getElementById('game');
  canvas.width = CONFIG.viewWidth;
  canvas.height = CONFIG.viewHeight;
  const ctx = canvas.getContext('2d');
  const state = createState(seed);
  const input = createInput();
  window.__emberfall = state; // exposed for playtests and screenshots

  const shot = params.get('shot');
  if (shot) setupShot(state, shot);

  // Keyboard shortcuts that need the state: F cooks, R restarts after death.
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyF') cookAtFire(state);
    if (e.code === 'KeyR' && state.player.dead) window.location.reload();
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleInput(state, input);
    step(state, input, dt);
    render(state, ctx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

startGame();
