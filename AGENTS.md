# Hollow Cairn: guide for coding agents

A browser action roguelike (connected world of single-screen rooms). ES modules, three.js for the
world view, HTML/CSS for the HUD, synthesized Web Audio. No build step.

## Install and run
- Requires Node 20 or newer (developed on Node 24). Nothing to install: three.js is vendored in
  `vendor/three/` and imported through `#three` (see `package.json`). `npm install` is not needed.
- `npm start` runs `server.js` on http://localhost:5173 (the game).
- http://localhost:5173/dev.html is the test room: spawn enemies and bosses, pick classes, weapons,
  abilities and arenas. Add new content in `src/dev/workshop.js`; see `src/dev/README.md`.
- `node test-support/enemy-balance.js` prints the enemy balance table (hit share per class, group kill times).
- `npm test` runs the whole headless suite (`node --test`, folder `tests/`). It must end with 0
  failures before you report work as done.
- If port 5173 is busy a server is probably already running. Reuse it; do not start a second one and
  do not stop processes you did not start.

## Layout
- `src/engine/`: deterministic 2D simulation. `game.step(dt, input)` advances it (input has x, y,
  aim, attack, dash, drink, interact). Campaign, saves, forge, ferry, NPC state live here.
- `src/heroes/`: classes (rogue, priest, warlock, druid), abilities, movement abilities.
- `src/encounters/`: enemies, behaviors, loot, relics, and `boss/` (boss moves, phases, arenas). `lands/` has one file per
  land with its roster, `squad.js` coordinates a room's enemies, `elites.js` holds the elite affixes.
- `src/world/`: screens, regions, layouts, locks, story. `src/world/scene/` is the three.js
  presentation of them.
- `src/presentation/`, `src/cards/`, `src/art/`, `src/audio/`, `src/app.js`: UI, icons, art, music.
- `src/dev/`: test room. `tests/`: all tests. `docs/`: architecture and design specs.
- Read `docs/ARCHITECTURE.md` first, then `docs/design/world/` (01 story, 02 world map, 03 NPCs; 05
  to 17 are the staged build specs, 17 being the latest: the enemy overhaul).

## Rules
- The simulation stays deterministic and free of DOM and three.js. Visuals only read game state.
- Content is data plus a small rule; new enemies, weapons, abilities and arenas must be spawnable in
  the test room and covered by a test.
- Every screen exit needs a matching return; main-path bosses must be reachable with no movement
  ability. Movement abilities are keys to optional places.
- Saves must keep loading: when changing save data add a migration and test an old save.
- The project is not tested in a browser by agents. Verify with `npm test`, `node --check`, and
  headless or fake-scene scripts. Say plainly what was not verified.
- Work in parallel by file ownership. When a task names an owner split (for example "Part A rules and
  tests, Part B visuals and audio"), edit only your files and ask the coordinator about the rest.
- Do not commit `node_modules/` or `.DS_Store` (already in `.gitignore`).
