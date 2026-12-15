# Stage 4: movement abilities and the locks that use them

Build order item 4 (02-world.md section 7, 04-later-systems.md "Movement abilities").

Two workers run at the same time in this folder. **Edit only the files your part owns.** The
contract in section 3 is how the parts meet. If the contract is not enough, ask the coordinator
instead of editing the other part's files. The project is not a git repository; do not init one.

## 1. The abilities (Space; one equipped at a time)

| id | name | behaviour | range | time | cooldown |
| -- | ---- | --------- | ----- | ---- | -------- |
| class-dash | per class | unchanged | per class | per class | per class |
| root-leap | Root Leap | unchanged: leaps broken ground | 200 | .28 | 1.9 |
| blink | Blink | near-instant jump in the move/aim direction; passes iron grates, cover and enemies; never through room walls; lands on valid floor | 180 | .08 | 2.4 |
| grapple | Grapple | pulls you to an anchor post within +-25 degrees of aim, over any gap; with no anchor, pulls you to the first enemy on the line, stopping short of it; with no target nothing happens and no cooldown is spent | 320 | by distance, about .25 | 2.2 |
| shadow-swap | Shadow Swap | short dash that leaves a decoy enemies attack for 3 s; press again within 3 s to return to it (works even though the cooldown has not started); cooldown starts after the return or when the decoy expires | 150 | .16 | 5 |
| gale-glide | Gale Glide | long straight glide that crosses long gaps; ignores ground hazards while airborne | 320 | .55 | 3 |
| tide-dive | Tide Dive | submerge: untargetable, can steer, crosses deep water; surfacing splashes nearby enemies for small physical damage (about 15) | 180 | .6 | 3.2 |

Invulnerability lasts the movement's duration, as dash does now. Root and stun prevent all of them.
Passives and hooks that fire on dash (`onDash`, `dash`, `dashStart`, `dashEnd`) fire for every
movement ability.

## 2. Locks

| feature | crossed by |
| ------- | ---------- |
| existing Rootways broken ground | Root Leap (as now), Gale Glide, Grapple to an anchor |
| gap with `needs: 'gale-glide'` (too wide to leap) | Gale Glide, Grapple |
| deep water with `needs: 'tide-dive'` | Tide Dive only |
| `kind: 'grate'` iron bars: stop walking, not projectiles or sight | Blink only |
| `room.anchors: [{x, y}]` posts | used by Grapple |

A movement never ends inside a gap, grate or wall: it lands on the last valid floor before it.
Existing Root Leap behaviour and every existing lock keep working, and existing saves load.

In the real game only Root Leap can be earned so far. The other five are earned in regions that
do not exist yet, so they are reachable only in the test room (dev.html) for now. Do not add a
way to get them in the real game.

## 3. Contract between the parts

- `src/heroes/movement.js` defines the abilities as data:
  `{ id, name, description, distance, duration, cooldown, color }`. The class dash is resolved per
  class. `catalog.movement` is a Map of them, and `createCatalog({ movement: [...] })` and the
  test room workshop (`movement: []`) can add more.
- `game.movementSkill` (equipped id), `game.movementDash` (definition of the equipped one),
  `game.movementAbilities` (Set of learned ids), `game.movementOptions()` returns
  `[{ id, name, description, learned }]`, `game.equipMovement(id)` works at a Waycairn (rest mode).
- `player.dash.kind` is the movement id while moving. `gale-glide` means airborne, `tide-dive`
  means submerged.
- `game.decoy` is `null` or `{ x, y, expiresAt }`.
- `game.effect(type, { x, y, toX, toY, radius, color })` with types `dash`, `root-leap` (existing),
  `blink`, `grapple`, `shadow-swap`, `shadow-return`, `gale-glide`, `tide-dive`, `tide-surface`.
- `sandbox.setMovement(id)` in the test room equips any ability without unlocking.
- Room data: `room.terrain` entries as in section 2, `room.anchors` (may be absent).
- Test room arena id `movement-course`, label "Movement course".

## 4. Part A: rules and tests

Owns: `src/engine/`, `src/heroes/`, `src/encounters/`, `src/world/*.js` (not `src/world/scene/`),
`src/dev/{sandbox,arenas,workshop,fixtures,main}.js`, `src/dev/README.md`, `README.md`, `tests/`.

- Implement sections 1 to 3, including save/load and old-save migration.
- Replace the hard-coded `root-leap` / `class-dash` checks with the registry.
- Enemies aim at the decoy while it lasts and cannot target a submerged player. Bosses too.
- Build the `movement-course` arena: one station for each lock type in section 2, a few anchors,
  room to fight, and every station crossable back and forth.
- Tests for each ability and each lock (crosses with the right one, blocked with the others,
  never ends inside a feature), decoy return, cooldown rules, save round trip.
- Done when `npm test` passes with no failures.

## 5. Part B: visuals and UI

Owns: `src/world/scene/`, `src/presentation/`, `src/cards/`, `src/audio/`, `src/app.js`,
`src/dev/panel.js`, `src/dev/dev.css`, `dev.html`, `index.html`.

- three.js: a distinct, readable effect and sound for each movement (Blink: flash and afterimage;
  Grapple: visible cable to the target; Shadow Swap: a translucent decoy of the hero while
  `game.decoy` exists; Gale Glide: the hero lifts with wind streaks and a ground shadow; Tide
  Dive: the hero goes under with ripples, splash on surfacing).
- Floor models for grates, long gaps, deep water and anchor posts. A player must be able to tell
  from the look which movement each lock needs; show a short label when standing near one, naming
  the movement ("Needs Blink").
- HUD Space slot: icon per movement, cooldown, hover tooltip with name, description and numbers.
- Waycairn rest screen: choose among learned movements from `game.movementOptions()`.
- Test room panel: a "Movement" picker using `sandbox.setMovement(id)`.
- The code of Part A may not exist yet while you work. Code against the contract and check
  optional things defensively. Nobody will look at a browser for you; the user does the visual
  test. Verify what you can without one: `node --check` on changed files, and a fake-DOM or
  fake-scene smoke run where practical.

## 6. Report

End with: files changed, what was verified and how, what was not verified, and any deviation
from this spec.
