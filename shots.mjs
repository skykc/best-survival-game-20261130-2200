// EMBERFALL VALE — screenshot + playtest runner (dev tooling, not part of the entry).
// Serves game/ over HTTP, opens each ?shot= in headless Chrome, saves screenshots/
// and playtests the live game: move, chop, craft, cook, wait for night. Exits 1 on
// any console error or failed assertion.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/makefun/shot-tools/package.json');
const puppeteer = require('puppeteer');

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, 'game');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const path = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = join(root, path);
  if (!existsSync(file) || !file.startsWith(root)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;
const base = `http://localhost:${port}`;

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--window-size=1280,800'],
});
const errors = [];
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
for (const shot of shots) {
  await page.goto(base + '/' + shot.query, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 900));
  await page.screenshot({ path: join(here, 'screenshots', shot.name), type: 'jpeg', quality: 82 });
  console.log('shot saved: ' + shot.name);
}

// ---- playtest on the live game (no ?shot) ----
await page.goto(base + '/?seed=7', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 500));
const state0 = await page.evaluate(() => window.__emberfall && ({
  title: window.__emberfall.showTitle, day: window.__emberfall.day,
  hp: window.__emberfall.player.hp, wood: window.__emberfall.inv.wood,
}));
console.log('initial state: ' + JSON.stringify(state0));
if (!state0 || !state0.title) throw new Error('title screen did not show');

// Dismiss title, walk right, chop the nearest tree by clicking near the player.
await page.mouse.click(640, 400);
await new Promise((r) => setTimeout(r, 200));
await page.keyboard.down('KeyD');
await new Promise((r) => setTimeout(r, 700));
await page.keyboard.up('KeyD');
const moved = await page.evaluate(() => window.__emberfall.player.x);
console.log('player x after walk: ' + moved);
if (moved <= 1300) throw new Error('player did not move');

// Find a tree near the player and click on it three times to chop it down.
const tree = await page.evaluate(() => {
  const s = window.__emberfall;
  const t = s.world.trees.map((tr) => ({ x: tr.x, y: tr.y, d: Math.hypot(tr.x - s.player.x, tr.y - s.player.y) })).sort((a, b) => a.d - b.d)[0];
  return t;
});
console.log('nearest tree: ' + JSON.stringify(tree));
const cam = await page.evaluate(() => window.__emberfall.camera);
for (let i = 0; i < 4; i++) {
  await page.mouse.click(tree.x - cam.x, tree.y - cam.y);
  await new Promise((r) => setTimeout(r, 250));
}
const afterChop = await page.evaluate(() => ({ wood: window.__emberfall.inv.wood, trees: window.__emberfall.world.trees.length }));
console.log('after chop: ' + JSON.stringify(afterChop));
if (afterChop.wood < 3) throw new Error('chopping did not give wood');

// Craft a campfire (give resources first via the live state, as a player would have gathered).
await page.evaluate(() => { const s = window.__emberfall; s.inv.wood = 10; s.inv.stone = 10; s.inv.fiber = 10; });
await page.keyboard.press('KeyC');
await new Promise((r) => setTimeout(r, 300));
await page.mouse.click(640, 196); // first recipe row: Campfire
await new Promise((r) => setTimeout(r, 300));
const afterCraft = await page.evaluate(() => ({ fires: window.__emberfall.world.fires.length, wood: window.__emberfall.inv.wood }));
console.log('after craft: ' + JSON.stringify(afterCraft));
if (afterCraft.fires < 1) throw new Error('campfire was not built');
if (afterCraft.wood !== 5) throw new Error('campfire cost not deducted');

// Cook: give meat, stand near the fire, press F.
await page.evaluate(() => { const s = window.__emberfall; s.inv.meat = 1; s.player.x = s.world.fires[0].x + 40; s.player.y = s.world.fires[0].y; });
await page.keyboard.press('KeyF');
await new Promise((r) => setTimeout(r, 200));
const afterCook = await page.evaluate(() => ({ cooked: window.__emberfall.inv.cooked, cookedMeal: window.__emberfall.flags.cookedMeal }));
console.log('after cook: ' + JSON.stringify(afterCook));
if (afterCook.cooked < 1) throw new Error('cooking did not work');

// Fast-forward to night and confirm wolves spawn. Set the clock straight past
// 20:00 — headless swiftshader runs rAF at ~5fps with dt clamped, so the clock
// advances far slower than wall time and a "wait for 20:00" approach is flaky.
await page.evaluate(() => { const s = window.__emberfall; s.clockHour = 20.5; s.clockSec = ((20.5 - 8) % 24) * (150 / 24); });
await new Promise((r) => setTimeout(r, 2000));
const night = await page.evaluate(() => ({ night: window.__emberfall.isNight, wolves: window.__emberfall.world.wolves.length, hour: window.__emberfall.clockHour }));
console.log('night state: ' + JSON.stringify(night));
if (!night.night || night.wolves < 1) throw new Error('night/wolves did not trigger');

await browser.close();
server.close();
if (errors.length > 0) {
  console.log('ERRORS:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('PLAYTEST OK — no console errors');
