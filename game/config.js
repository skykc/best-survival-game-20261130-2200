// EMBERFALL VALE — balance numbers and crafting costs.
// Every tunable number lives here so the rest of the game reads one source of truth.
export const CONFIG = {
  title: 'EMBERFALL VALE',
  subtitle: 'survive 7 days — 5 gauges, 12 crafts, day-night wolves, storm weather',
  worldWidth: 2600,
  worldHeight: 1900,
  viewWidth: 1280,
  viewHeight: 800,
  // One full day is 150 seconds of play; night is the last 45 seconds of it.
  dayLengthSec: 150,
  nightStartHour: 20, // 20:00
  nightEndHour: 6, // 06:00
  startHour: 8, // Day 1 starts at 08:00
  playerSpeed: 210,
  dodgeSpeed: 520,
  dodgeCooldownSec: 1.6,
  gatherRange: 74,
  chopHitsTree: 3,
  mineHitsRock: 3,
  pickHitsBush: 1,
  wolfSpeed: 165,
  wolfAttackRange: 34,
  wolfDamage: 9,
  wolfHealth: 30,
  spearDamage: 16,
  fireWarmRadius: 170,
  fireLightRadius: 260,
  // Gauge drains per second (hunger/thirst drain faster at night and in storms).
  drain: {
    hungerPerSec: 0.55,
    thirstPerSec: 0.7,
    warmthPerSecDay: 0.25,
    warmthPerSecNight: 0.9,
    warmthPerSecStorm: 2.4,
    energyPerSec: 0.35,
    starveHpPerSec: 1.6,
    dehydrateHpPerSec: 1.9,
    freezeHpPerSec: 1.4,
  },
  restore: {
    berryHunger: 14,
    berryHp: 2,
    meatHunger: 26,
    cookedMeatHunger: 38,
    cookedMeatHp: 6,
    waterThirst: 26,
    rawWaterHp: -4,
    herbHp: 10,
    sleepEnergyPerSec: 9,
    sleepHpPerSec: 1.2,
  },
};

// Crafting recipes: id, name, cost, what it gives, and the choice it forces.
export const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Warmth + light. Cook meat here. Wolves keep their distance.', kind: 'build' },
  { id: 'shelter', name: 'Shelter', cost: { wood: 8, fiber: 4 }, desc: 'Sleep to restore Energy and Health. Safe from the storm.', kind: 'build' },
  { id: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 }, desc: 'Carry light at night. +Warmth while held.', kind: 'item' },
  { id: 'spear', name: 'Spear', cost: { wood: 3, stone: 2 }, desc: 'Fight wolves. Click to thrust.', kind: 'item' },
  { id: 'snare', name: 'Snare Trap', cost: { fiber: 2, wood: 1 }, desc: 'Catches rabbits on its own. Check it each morning.', kind: 'build' },
  { id: 'medicine', name: 'Herbal Medicine', cost: { herb: 2, berry: 1 }, desc: 'Restores 25 Health. Eat berries now, or save them for this?', kind: 'item' },
  { id: 'bandage', name: 'Fiber Bandage', cost: { fiber: 3, herb: 1 }, desc: 'Restores 12 Health instantly.', kind: 'item' },
  { id: 'waterskin', name: 'Waterskin', cost: { fiber: 2, berry: 1 }, desc: 'Carry 3 drinks of river water. Boil at a fire to make it safe.', kind: 'item' },
  { id: 'axe', name: 'Stone Axe', cost: { wood: 2, stone: 2 }, desc: 'Chop trees in 2 hits instead of 3.', kind: 'item' },
  { id: 'pickaxe', name: 'Stone Pick', cost: { wood: 2, stone: 3 }, desc: 'Mine stone in 2 hits instead of 3.', kind: 'item' },
  { id: 'tent', name: 'Lean-to Tent', cost: { wood: 4, fiber: 6 }, desc: 'A small roof: rest anywhere, slow Energy drain at night.', kind: 'build' },
  { id: 'smoker', name: 'Meat Smoker', cost: { wood: 4, stone: 2 }, desc: 'Turns raw meat into smoked meat that never spoils.', kind: 'build' },
];

export const MISSIONS = [
  { day: 1, text: 'Day 1 — Build a campfire', done: (s) => s.world.fires.length > 0 },
  { day: 2, text: 'Day 2 — Craft a spear, drive off a wolf', done: (s) => s.flags.wolfRepelled },
  { day: 3, text: 'Day 3 — Build a shelter, sleep a night', done: (s) => s.flags.sleptInShelter },
  { day: 4, text: 'Day 4 — Set a snare, catch a rabbit', done: (s) => s.flags.snareCaught },
  { day: 5, text: 'Day 5 — Cook a meal at the fire', done: (s) => s.flags.cookedMeal },
  { day: 6, text: 'Day 6 — Survive a storm night healthy', done: (s) => s.flags.survivedStorm },
  { day: 7, text: 'Day 7 — Last dawn: still standing', done: (s) => s.day >= 7 && s.clockHour >= 6 },
];

// Vale Radio: short story beats from other survivors, one per in-game day part.
export const RADIO_LINES = [
  { day: 1, hour: 9, text: 'VALE RADIO: "…if anyone hears this — the old mill still has dry wood. — Mara"' },
  { day: 1, hour: 15, text: 'VALE RADIO: "Wolves hunt after dark. Keep a fire between you and the trees. — Mara"' },
  { day: 2, hour: 8, text: 'VALE RADIO: "Day two. The river water is safe only boiled. Learn it once. — Old Thom"' },
  { day: 2, hour: 19, text: 'VALE RADIO: "A storm is coming over the ridge. Shelter is not optional. — Mara"' },
  { day: 3, hour: 10, text: 'VALE RADIO: "Berries by the river, herbs by the pines. The Vale provides, if you ask right."' },
  { day: 4, hour: 12, text: 'VALE RADIO: "I left a snare by the north clearing. Take the rabbit, leave the trap. — Thom"' },
  { day: 5, hour: 9, text: 'VALE RADIO: "Cooked meat, warm fire, full belly — that is the whole sermon. — Mara"' },
  { day: 6, hour: 18, text: 'VALE RADIO: "Last storm of the week tonight. Hold the fire. Hold on. — Mara"' },
  { day: 7, hour: 7, text: 'VALE RADIO: "Seven dawns. You made it. The Vale is yours now. — Mara"' },
];

export const ITEM_NAMES = {
  wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berry: 'Berry',
  herb: 'Herb', meat: 'Raw Meat', cooked: 'Cooked Meat', water: 'Water',
  torch: 'Torch', spear: 'Spear', medicine: 'Medicine', bandage: 'Bandage',
  waterskin: 'Waterskin', axe: 'Axe', pickaxe: 'Pick', tent: 'Tent', smoker: 'Smoker',
};
