# Stage 1 spec: the connected world

Approved direction: 01-story, 02-world, 03-npcs-quests, 04-later-systems. This stage builds the framework plus Lanternrest, Marmalade Meadows, Whisperwood and the Rootways (31 screens). It replaces the linear 6-floor run.

Not in this stage: NPC questlines, random encounters, weapons, infusions, boss AI rework, other movement abilities, scrolling camera, the other regions. Keep the Lagoon, Stormspire, Gallowmere and Cathedral art, layouts, enemies and bosses in the code for later stages.

## 1. Game flow
- Title: Continue / New journey (pick a class). One save slot. Starting over asks for confirmation before erasing.
- A new journey starts at the Old Cairn (T3) with a short line of story and prompts for move, attack, talk and rest.
- Modes: playing, paused, loot, dialogue, map, rest, shop, dead. Every menu pauses the simulation; Esc closes it.

## 2. World model
- A data-only world graph: each screen has `id`, `region`, `layer` (surface or under), grid `x,y`, `type`, `layout`, `exits`, `encounter`, and optional `waycairn`, `lock`, `secret`.
- Exits: north, south, east, west (walk into the opening) and up, down (stand on the stair or hole and press C). Every exit works both ways unless marked one-way. You appear at the matching doorway.
- All screens are 960x540 with existing bounds. Each gets its own hand-made layout (reuse the authored rooms where they fit). Doorways are always reachable.
- Fleeing is allowed. Only **ambush** and **boss** screens seal their exits until won. Leaving a screen resets its living enemies; they never follow you.
- A cleared screen stays empty until you rest or die.
- Gap locks need Root Leap. Bar gates open from one side and then stay open.

## 3. Screens
Grid north is y-1. Types: C combat, A ambush, Q quiet, T treasure, N NPC, B boss. (W) = Waycairn.

### Lanternrest (safe, no enemies, new warm village look at dusk)
| id | name | x,y | type | exits |
| -- | ---- | --- | ---- | ----- |
| T1 | Lantern Square (W) | 0,0 | N | N T2, W T3, E M1 |
| T2 | Kettle Forge (Fennick) | 0,-1 | N | S T1 |
| T3 | Old Cairn (W, start) | -1,0 | Q | E T1 |

### Marmalade Meadows (danger 1)
| id | name | x,y | type | exits and notes |
| -- | ---- | --- | ---- | --------------- |
| M1 | Gate Field (W) | 1,0 | C | W T1, E M2. First fight, one enemy |
| M2 | Mushroom Stair | 2,0 | C | W M1, N M3, E M4, S M10 |
| M3 | Bus Graveyard | 2,-1 | C | S M2, N W10 (bar gate, opens from W10) |
| M4 | Flower Ring | 3,0 | A | W M2, S M5, E M6 |
| M5 | Sleeping Screen | 3,1 | Q | N M4, W M10, E M7 |
| M6 | Long Furrow | 4,0 | C | W M4, S M7, E M8, N W1 |
| M7 | Picnic Hollow | 4,1 | T | N M6, W M5, S closed (Lagoon, later) |
| M8 | Gumroot Nursery (W) | 5,0 | C | W M6, E M9 |
| M9 | Mother's Bowl | 6,0 | B | W M8. Mother Gumroot |
| M10 | Broken Fence | 2,1 | C | N M2, E M5. Gap to a secret chest |

### Whisperwood (danger 2)
| id | name | x,y | type | exits and notes |
| -- | ---- | --- | ---- | --------------- |
| W1 | Treeline (W) | 4,-1 | Q | S M6, N W2 |
| W2 | Listening Path | 4,-2 | C | S W1, W W3, E W4, N W6 |
| W3 | Fern Hollow | 3,-2 | A | E W2, N W5, W W10 (gap) |
| W4 | Fallen Giant | 5,-2 | C | W W2, N W7, E W9, down R8 (opens from below) |
| W5 | Witch's Ring | 3,-3 | C | S W3, E W6 |
| W6 | Lantern Glade (W) | 4,-3 | N | W W5, S W2, E W7, N W8 |
| W7 | Shield Walk | 5,-3 | C | W W6, S W4 |
| W8 | Hollow Trunk | 4,-4 | C | S W6, down R1 |
| W9 | Thorn Gate | 6,-2 | C | W W4, E closed (Gallowmere, later) |
| W10 | Owl's Height | 2,-2 | T | E W3 (gap), S M3 (lever opens the gate) |

### Rootways (danger 2, underground: new look with huge roots, glowing water, fungus light, darkness at the edges)
| id | name | x,y | type | exits and notes |
| -- | ---- | --- | ---- | --------------- |
| R1 | Root Stair (W) | 4,-4 | Q | up W8, S R2 |
| R2 | Dripping Way | 4,-3 | C | N R1, W R3, E R4, S R6 |
| R3 | Glow Cistern | 3,-3 | C | E R2, S R5. Water terrain |
| R4 | Beetle Tunnels | 5,-3 | A | W R2, S R8 |
| R5 | Bellows Cache | 3,-2 | T | N R3, E R6 |
| R6 | Choked Gallery (W) | 4,-2 | C | W R5, N R2, S R7 |
| R7 | Surveyor's Heart | 4,-1 | B | N R6. Root Surveyor |
| R8 | Old Lift | 5,-2 | C | N R4, up W4 (lever) |

## 4. Enemies
- Counts: danger 1 screens 1-2 enemies, danger 2 screens 2-3. Ambush screens add one.
- Meadows pool: gumroot, rust tinker, bramble stalker. Whisperwood: stalker, shellback, bog witch, candle acolyte. Rootways: gumroot, marsh diver (burrows), stalker, bog witch, tinker.
- Each screen has 2 or 3 hand-picked groups; one is chosen per cycle (seeded). No elites on danger 1; at most one elite per screen on danger 2.
- Danger sets HP and damage. Retune the two bosses for their new place.
- Mother Gumroot reward: a relic and a large echo sum. Root Surveyor reward: moon shard and Root Leap.

## 5. Waycairns, death, echoes
- Press C to light or rest. Resting heals fully, refills the flask, saves, starts a new cycle (enemies and drops reshuffle) and sets your return point.
- Rest menu: rearrange abilities from your satchel, travel, leave.
- Travel between any lit Waycairns, from the rest menu or from the map while standing at one.
- Death: return to your Waycairn, new cycle. Keep abilities, relics and progress. Your echoes stay as a marker on the screen where you died (at a safe spot); touch it to recover. Dying again first loses them.
- Bosses reset to full on death and stay dead once beaten.
- **Flask:** H heals 35% of max HP with a short drinking pause. 3 charges, refilled by resting.
- **Echoes:** every kill gives some, scaled by danger.

## 6. Abilities
- Drops and the Q/E/R/F slots work as today. Every ability found stays in the satchel; swap them at a Waycairn.
- Picking up a duplicate levels it, up to its maximum; past that it turns into echoes.
- **Root Leap** (Space): after the Surveyor, a longer arcing leap that crosses marked gaps and lands only on valid ground. It can be swapped with the class dash at a Waycairn, and opens gaps even when not equipped by pressing C at the edge.

## 7. Screens of the interface
- **Map (M):** visited screens drawn on the grid, surface and under as two tabs; Waycairns, you, your echo marker, locked exits with the lock type, unexplored exits as stubs.
- **HUD:** region and screen name, flask charges, echoes, "C: talk/rest/climb" prompt near anything usable.
- **Dialogue:** portrait, name, text, up to 3 replies, keyboard and mouse.
- **Journal (J):** what people have told you. Story and hints only.
- **Fennick's forge (only NPC this stage):** spend echoes on +8 max HP (rising cost), a flask charge (up to 6), or one ability level. A few lines of dialogue that change after each boss.

## 8. Saving
localStorage, versioned: class, stats, abilities, satchel, relics, flask, echoes and marker, lit Waycairns, visited screens, opened gates, dead bosses, cycle number, seed, dialogue flags. Save on rest, screen change, purchase, boss kill and death. Loading puts you at your Waycairn. A damaged or old save falls back to a new journey without crashing, and is not overwritten until the player confirms.

## 9. Feel
- Screen changes slide or fade in under 0.3 s, with a short safe moment on arrival: enemies cannot attack for 0.8 s.
- First entry to a region shows its name large. Each region keeps its own music; town and Rootways need new scores; rest has a short chime.

## 10. Acceptance
- `npm test` passes. Tests cover: every exit has a matching return; every screen is reachable from T3 with the right locks and Root Leap only needed for optional secrets and shortcuts; doorways connected inside every layout; save round trip; death and echo recovery; rest reshuffle; travel; boss stays dead.
- A headless run walks T3 to both bosses for every class without exceptions.
- No browser testing by the worker; the player tests visuals.
