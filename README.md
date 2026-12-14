# When the Mountain Calls — The ASCII Roguelike

[![make.fun bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/wantakimax6/when-the-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/wantakimax6/when-the-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**One adventurer, shown as `@`, crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time, to settle one quest — recover a relic, break a curse, or drive out a beast — and the mountain answers every call you make.**

## The hook

- **THE CALL** — press `C` to sound the Horn of Calling. It reveals the true clue direction and marks every creature in the region… but every beast hears it and converges on you. Risk against reward in one keypress.
- **GEAR GATES DANGER** — Rope crosses the Cliff Gap, a Lantern lights the Dark Caves, Crampons hold on ice, a Torch wards the cold dark. What you carry decides where you can go, and the HUD says so.
- **THE PASS CHANGES** — settle the quest and the way back is not the way in: an avalanche seals the old trail, a shortcut crack opens, beasts migrate into cleared regions, and a snowstorm cuts your sight. The run only ends back at Base Camp, alive.

## Features

- **Nine seeded regions** — Base Camp, Pine Hollow, Frozen Lake, Ice Steps, Shrine Rise, Cliff Gap, Dark Caves, Wurm Den, Summit Altar — reproducible from the seed shown on screen.
- **One quest per seed** with a true clue in plain words: recover the Sunken Bell, light three shrine braziers, or drive out the White Wurm.
- **Ordinary encounters with a real tactical choice** — every Stone Wolf, Cave Bat swarm, Ice Wraith, Snow Leopard and Rockfall offers **FIGHT / LURE AWAY / SLIP PAST** with the exact costs printed on screen. Terrain changes the odds: high ground `h`, choke points, pushable boulders `O`, darkness without a Lantern.
- **Dense screenshot-first HUD** — seed, region, quest and clue, gear with counts, encounter choices, nine-region minimap, message log and terrain legend, all in one frame.
- **Death and victory run reports** — cause, turns, regions, gear, and encounters resolved by each choice.
- **Synthesised sound, zero files** — wind ambience, horn call, footsteps, combat thuds, shrine chime, victory motif (Web Audio, `M` to mute).
- Title screen with seed entry and quest preview, pause, and a help screen listing every key.
- All art drawn in code. No external assets.

## Controls

| Key | Action |
|---|---|
| Arrows / WASD | Move one tile (one turn) |
| `C` | Sound the Horn of Calling |
| `E` | Interact: relic `&`, brazier `*`, cache `?` |
| `G` | Pick up a gear cache |
| `1` / `2` / `3` | Choose in an encounter |
| `R` | Rest: 1 ration, restore stamina |
| `P` / `H` / `M` / `N` | Pause / help / mute / new run |

Deterministic screenshot states: `?shot=start&seed=7`, `?shot=call&seed=7`, `?shot=return&seed=7`, `?shot=end&seed=7`.

## How to run

No build step, no network, no dependencies — plain ES modules on a canvas.

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static file server. To package the entry the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## Source layout

Each file has one clear job: `game/src/config.js` (palette, glyphs), `random.js` (seeded PRNG), `regions.js` (the nine regions), `quest.js` (quest + true clue), `gear.js` (inventory and gating), `encounters.js` (creatures and the three-way choice), `world.js` (seeded map generation and the changed pass), `state.js` (turn loop and rules), `render.js` (the dense HUD), `input.js`, `audio.js` (synthesised sound), `shots.js` (deterministic screenshot states), `main.js` (boot).

MIT licensed. Built for the make.fun bounty [When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).
