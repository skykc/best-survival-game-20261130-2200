# EMBERFALL VALE: survive 7 days — 5 gauges, 12 crafts, day-night wolves, storm weather

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/skykc/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/skykc/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete 2D canvas survival game, built for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200). You are the last survivor in Emberfall Vale, a pine valley with a river, a ruined mill, and wolves that own the night. Survive 7 days.

## The game

- **5 gauges, always visible:** Health, Hunger, Thirst, Warmth, Energy. Empty Hunger, Thirst or Warmth eats your Health.
- **Day-night rhythm:** gather safely by day; at night the dark closes in and wolves circle your fire.
- **Gather and build:** chop pines, mine stone, pick berries and herbs, drink from the river, hunt rabbits and deer — then craft 12 things: campfire, shelter, torch, spear, snare trap, herbal medicine, bandage, waterskin, stone axe, stone pick, lean-to tent, meat smoker.
- **Costly choices:** burn wood for warmth or save it for a shelter; eat berries now or save them for medicine; drink river water raw or boil it at a fire; forage in the storm or rest in the shelter.
- **Threats on screen:** wolves that hunt at night and keep away from firelight, storm rain that drains Warmth fast.
- **Missions + story:** a "Survive 7 Days" checklist (one task per day) and Vale Radio — short messages from other survivors.

## Controls

WASD / arrows to move · Click to chop, mine, pick, hunt, or attack with the spear · E drink / interact · C crafting · F cook at a fire · Space dodge · 1–4 eat / drink · R restart after death.

## Play it

Serve `game/` with any static HTTP server and open `game/index.html` in a desktop browser:

```
node serve.ts
```

then open http://localhost:8080. No network requests, no libraries — the whole game is plain ES modules written for this entry, split one job per file under `game/`.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
