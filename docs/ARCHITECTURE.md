# Hollow Cairn architecture

The browser entry point is `index.html` → `src/main.js`. The game uses plain ES modules, Three.js for the world, HTML/CSS for the interface and Web Audio for sound. The static server uses Node's built-in modules. Start it with `npm start` and run the headless suite with `npm test`. The browser and Node tests resolve `#three` to the same vendored Three.js 0.186.1 module. The package is pinned in `package.json` and the lockfile. The browser import map points to `vendor/three/`, which includes both runtime modules and their MIT license. Serving the game requires a local HTTP origin and no external requests.

## Simulation

The browser and Node tests drive `game.step(STEP, input)` at a fixed step of 1/120 second. Input supports movement axes `x` and `y`, world-space `aim`, held `attack`, edge-triggered `dash`, `interact`, `drink` and `cancelAttack`, and an iterable of zero-based `casts`. Release commits a charged weapon attack. Pointer cancellation cancels the charge. The browser dispatches interaction and flask commands directly from C and H. The modes are `select`, `playing`, `paused`, `loot`, `equipment`, `map`, `rest`, `dialogue`, `shop`, `market`, `journal` and `dead`. Gameplay advances in `playing`. Esc leaves equipment on the ground or returns to the forge without buying.

`new Game({ catalog, world, startScreen })` defaults to the production catalog and Stage 1 graph. `game.start(classId, seed?)` begins a new journey at the Old Cairn. Presentation reads `game.room.screen`, `player`, `drops`, `pendingDrop`, `echoes` and `flask`. The room holds instanced terrain, enemies, arrival protection, and the encounter's clear and seal state. The renderer and UI subscribe to room and mode changes. The entry point owns keyboard, mouse, the fixed-step loop and persistence wiring.

## Connected world

`src/world/world.js` defines 31 screens across Lanternrest, Marmalade Meadows, Whisperwood and the underground Rootways. Each node has a stable `id`, a `region` catalog ID, `layer`, map `x` and `y` with north at y−1, a `type`, one authored `layout` and its `exits`. Combat nodes list seeded encounter groups and boss nodes name their boss. Waycairns, treasure and secrets have explicit coordinates. The other lands' art, layouts, encounters and scores remain available as content.

Cardinal exits use the matching edge opening in the destination. Up and down use C at the stair or opening. Exit records hold `to` and may specify `arrival` for a different entry direction or `point` for an interior stair. Connections have reciprocal exits unless authored as one-way. A `closed` exit is a visible dead end pending later content. An exit with a persistent `gate` can be opened by C from an exit marked `opensHere` and may supply a `lever` position. M6 north leads to Whisperwood, and W8 connects to R1 underground. W10 opens the M3 bar from the forest side. R8 opens the lift to W4 from below. The W3/W10 crossing and M10 cache require Root Leap. Both bosses can be reached before earning Root Leap. M7 south and W9 east are closed boundaries for later regions.

Screens share the 960×540 canvas and arena bounds. Layouts define obstacles, scenery and tagged spawn points. The game instantiates fresh terrain and actors when entering a room, then places the player just inside the opposite threshold. Ordinary combat permits retreat. An ambush or boss seals its passages until clear. A new room fades in over 0.24 seconds, gives 0.8 seconds of enemy arrival protection, and shows a title on the first visit to its region. The chart uses discovered world coordinates, displays unknown connections as short lines, and includes the current location, Waycairns, locks and the lost-echo marker.

Art seeds are derived from journey seed and screen ID, so the same screen is recognizable on each visit. A seed-specific rotation of authored groups changes each combat screen's group when the cycle advances. Danger affects health and damage. Danger 2 drafts can assign one deterministic elite from the existing affix pool. Draft randomness stays independent of the simulation's subsequent combat draws. Combat and reward RNG are independent and seeded by journey, screen and cycle. Unfinished ordinary encounters are rebuilt on entry. Cleared encounters and their remaining pickups persist within the cycle. Rest or death starts a new cycle and resets ordinary cleared encounters. Defeated bosses and claimed treasure persist across cycles. Mother Gumroot awards the Jam Heart relic, 250 echoes and a choice of two weapon drops. The Root Surveyor drops equipment, awards a moon shard and unlocks Root Leap immediately. Both use their existing phase behavior with health and damage tuned for their screens.

At a Waycairn, C lights it if needed, makes it the return point, restores health and flask charges, starts a cycle and opens the satchel. Ability pickups go into the satchel and optionally into one of the four slots. Duplicates increase the retained level until capped, then award echoes. Travel requires a lit origin and destination and changes the return point without starting a cycle. Death replaces the previous echo marker, starts a cycle and allows return to the checkpoint. Touch the marker to recover its echoes. The flask has three starting charges and restores 35% max HP after a short drinking pause.

Root Leap is a selectable Space move at any Waycairn after it is learned. It follows the same 2D collision tests as dashes with separate distance, cooldown, permitted gaps and landing checks. Class dashes can still cross ordinary gaps with clear landings. Marked chasms require Root Leap. C at a marked bank uses the learned leap while the class dash is equipped. The renderer derives jump height from simulation dash progress.

## Dialogue, journal and forge

World screens place optional story features by ID and coordinate. C activates a feature within reach and line of sight. Fennick and the four readable landmarks use procedural Three.js models, and projected C prompts share the same interaction check as the HUD. `src/world/story.js` supplies line text, boss conditions for starting nodes, replies and journal notes. Reply buttons or keys 1–3 advance the graph. The journal opens with J or the corner button, shows the notes already learned, and returns to the previous screen when closed. Dialogue, the forge and the journal pause simulation.

Fennick changes his greeting based on which bosses are defeated. His forge offers +8 maximum health starting at 40 echoes and rising by 30 per purchase, a filled flask chamber starting at 65 echoes and rising by 25 until capacity reaches six, and a rank for a learned sigil starting at 45 echoes and rising by 30 per rank. Purchases validate funds and caps in the engine, update equipped copies of upgraded sigils, and save immediately. Menus sit inside the same viewport overlay as the map and rest menu. Long journal and forge lists scroll internally.

## Wandering stories and incidents

`src/world/stage-two.js` defines the voices, stage locations, reply text and scene pieces for the six Stage 2 stories and eight incidents. `src/engine/campaign.js` applies choices and advances durable states at region entry, rest, dialogue decisions and combat outcomes. The chart shows where known NPCs were last seen and can reveal places from Mara's maps. The journal records observations, warnings and losses. It carries no objective counters. Story-only loot and cursed relics stay outside the ordinary encounter drafts.

Bram's stock rotates with the cycle. A successful rescue or caravan defense gives a discount, and Fennick's choices set permanent forge prices and access to armor reforging on owned relics. The market commits purchases after checking price, caps and availability. Allies use the same terrain-aware steering and non-blocking actor movement as summons. Pim can be helped up, and Corvin's duel reaches a distinct yield stage before the finishing choice.

`src/engine/incidents.js` drafts up to two eligible sites per region after a rest with an independent seed stream. It excludes Waycairns, bosses, reserved story locations and Bram's current stop. The eight kinds are sampled without replacement. Each site opens an optional offer, and resolved, declined or departed sites stay unavailable for the cycle. A saved active encounter recreates its combat or escort actors if revisited after reload. Its durable phase survives while positions, temporary effects and combat HP are rebuilt. The mirror copies the current weapon and equipped rank data with reduced pressure. A death clears the old draft, and another rest creates the next one.

## Weapons and infusions

`src/heroes/weapons.js` defines nine drop weapons, the retained Dawn Scepter and Hush Ember starters, three quality tiers and six infusions. Every class can use every weapon. Twin Knives and Spear give the Rogue more movement during recovery. Greatsword and Ironbark Maul increase the Druid's poise damage. Chain Flail and Wand give the Warlock 8% more damage. Bow and Lantern extend the Priest's reach by 8%. Worn, Tempered and Masterwork weapons multiply damage by 0.93, 1 and 1.09. Casts, class passives and dashes continue to use the class definition.

`src/engine/weapon-combat.js` commits attacks from the equipped item and routes each hit through the existing damage pipeline. Spears use a swept line and other melee weapons use bounded arcs or circles. Bows and greatswords use a normalized charge tracked in simulation time. Wand bolts turn toward visible targets, the Lantern leaves a periodic damage patch, and the Moon Scythe remembers hits independently on its outbound and return legs. Maul breaks frontal guard and applies extra poise pressure. Heavy hits slow the simulation to quarter speed for 43 ms and surviving actors flash and recoil on hurt.

Fire applies Burn and chars an entire authored grass patch when the weapon touches it. Frost applies Chill and freezes an ordinary enemy on the third hit within the Chill window. It turns an authored water patch walkable for four seconds from the last contact. On thaw, actors on flooded ground move to safe footing. Bosses and authored Root Leap crossings retain their immunity. Storm jumps once to the nearest visible enemy in reach. Venom uses three independently ticking poison stacks, Blood heals from actual HP loss and Moonlight splits 30% of the hit into pure damage before resistance and wards. A split hit emits one damage event. Proc and periodic damage do not trigger another infusion. Swapping or changing the infusion clears in-flight weapon effects. Conditions already applied to enemies and terrain expire on their own timers or with the room.

C opens a comparison or infusion preview within range and line of sight. Walkover leaves gear untouched. Taking a weapon drops the previous weapon with its quality and removes its infusion. Applying an infusion always requires a separate confirmation. Fennick offers all six after the bellows are returned, and payment is committed only on confirmation. The duelist drops a Spear, Corvin drops a Masterwork Lantern, the shrine offers Moonlight for 10 maximum HP and the lost child's escort awards Frost. Authored and singing chests supply seeded weapon drops.

`src/encounters/loot.js` rolls gear with a separate stream so equipment draws preserve the base card, item and relic sequence. Ordinary enemies have independent 13% weapon and 9% infusion rolls. Elites use 45% and 31%. The standard boss profile guarantees a weapon and rolls a 65% infusion chance. Mother Gumroot uses a fixed two-weapon reward from a separate seed. The Moon Scythe takes 1%, 3.5%, 8% and 4% of successful weapon rolls for ordinary enemies, elites, bosses and chests respectively.

## Journey saves

`src/engine/journey-save.js` defines the single `hollow-cairn-journey` localStorage slot and validates version 1 before applying it. The stored JSON contains:

| Fields | Contents |
| --- | --- |
| `version`, `classId`, `seed`, `cycle`, `kills` | Journey identity and cycle state |
| `hp`, `stats`, `slots`, `satchel`, `relics` | Current health, permanent base stats, four equipped entries, learned ability levels and relic IDs |
| `weapon`, `infusion` | Equipped weapon ID and quality, and equipped infusion ID or null |
| `flask`, `echoes`, `echoMarker` | Flask capacity and charges, carried echoes, and optional lost echoes with screen ID, coordinates and amount |
| `checkpoint`, `lit`, `visited`, `cleared`, `openedGates`, `deadBosses`, `claimedTreasure`, `groundDrops` | Return point, discovered and cleared screens, persistent world flags and unclaimed rewards in cleared rooms |
| `movementAbilities`, `movementSkill`, `moonShards`, `dialogueFlags` | Learned movement, equipped Space move, earned shards and story flags |
| `journal`, `forgeHealthPurchases` | Discovered note IDs in reading order and the count used to price health upgrades |
| `campaign` | Story stages, carried quest items, known NPC locations, stock purchases, reforges, ending flags and incident lifecycle |

`game.snapshot()` returns a plain record. `game.load(raw)` validates it, creates a fresh actor, reapplies relics, restores durable progress and enters the saved Waycairn. Part 1 version-one saves default to the class dash and an empty shard list. Saves from before the forge default to an empty journal and zero health purchases. Saves from before Stage 2 initialize all wandering stories at their first stage. Saves from before Stage 3 equip their original Tempered starter without an infusion, and retired relic IDs such as Corvin's Lantern still load. Ground weapon entries retain their quality and one-time rewards retain their permanence across cycles. Older drops and echo markers inside the changed M10 cache enclosure are moved to nearby ground on entering that screen. Live enemies, temporary statuses, timers and effects are rebuilt or cleared. The game saves on journey creation, travel and other room changes, rest, death, boss defeat, room clear, and lasting inventory or echo changes. Each write replaces one localStorage value. When storage is blocked, the current session can still continue from its in-memory slot. A damaged or unsupported version is left intact and Continue is disabled. New journey asks before a new class can replace that slot. Audio settings, combat glow and card-frame records have separate keys.

## Modules and contracts

| Area | Modules | Responsibilities |
| --- | --- | --- |
| Engine | `src/engine/` | Fixed-step gameplay, actor movement, combat, status processing, checkpoint lifecycle and save validation |
| Heroes | `src/heroes/` | Four classes, abilities, status definitions and weapon and dash hooks |
| Enemies and bosses | `src/encounters/` | Behaviors, navigation, telegraphs, retained encounter tables, rewards and relics |
| World | `src/world/` | Screen graph, layouts and terrain effects |
| World rendering | `src/world/renderer.js`, `src/world/scene/` | Three.js camera, per-screen scenes, procedural models, combat effects and projected labels |
| Portraits and retained art | `src/art/` | Class-card portraits and original region art held for later lands |
| Presentation and audio | `src/presentation/`, `src/cards/`, `src/audio/` | HUD, title and menus, map, card records, synth scores and sound effects |

`createCatalog()` validates content and references. Each registry exposes `.list`, `.has(id)` and `.get(id)`. A class supplies stats, starting abilities, a weapon and a dash. An ability specifies its rarity, damage type, cooldown, max level and `cast({ game, caster, aim, angle, level, ability })`. Status definitions supply flags, modifiers and optional hooks.

Enemy records specify stats, a behavior ID, loot and optional poise, spawn tags and movement traits. Shared perception and movement live in `awareness.js`. Telegraphs, rushes and deflectable bombs live in `combat.js`. The behavior registry supplies `update({ game, enemy, player, dt })`. Patterned boss rotations live in `src/encounters/boss/`.

Collision distinguishes walls and live breakables, which block movement and shots, from deep water and void, which block ground movement. Shallows reduce ground speed and grass affects enemy awareness. Navigation respects clearance around blockers. Pickups are projected onto reachable ground.

## Combat and events

| API | Behavior |
| --- | --- |
| `game.damage(source, target, amount, type)` | Applies protection, defenses and wards. Physical uses armor. Magical uses resistance. Pure bypasses protections and ward absorption. Returns actual HP lost. |
| `game.arc(source, angle, options)` | Hits within a visible cone. Options include `range`, `spread`, `damage` and `type`. |
| `game.burst(source, center, options)` | Hits nearby visible targets. Options include `radius`, `damage` and `type`. |
| `game.fire(source, angle, options)` | Launches a swept projectile. Options include `speed`, `range`, `damage`, `type` and optional `radius` and `pierce`. |
| `game.move(actor, dx, dy)` and `game.isWalkable(point, radius)` | Clip movement to legal terrain and check landing clearance. Use `lineOfSight` for shot-blocking rules. |
| `game.applyStatus(target, id, duration, { source, power })` | Applies or refreshes a registered status. Attack options can carry a status payload. |
| `game.heal(target, amount)` | Restores HP up to the effective maximum and returns the amount restored. |
| `game.on(name, listener)` | Subscribes to game events and returns an unsubscribe function. |

Room, mode, save, rest, death, travel and clear events support presentation and persistence. Combat events expose effects, attacks, phases, loot, and damage. Music follows the region or active boss, with independent combat layers and a rest chime. Rootways has its own synthesized exploration score.

## World rendering

Simulation `x,y` map to Three.js `x,z`. The fixed 55° orthographic camera fits the arena on resize. A ray from the pointer intersects the ground plane for aim, and the same camera projects labels, health bars, words and markers into an HTML overlay. The simulation and renderer run from the same browser frame loop. Headless helpers construct scenes and validate projections without a DOM or WebGL context.

The world canvas fills the viewport. Camera fitting reserves space for the top controls, the notices and the bottom HUD. It fits both projected arena dimensions into the remaining rectangle and uses that same off-center projection for mouse rays and world labels. The centered HUD occupies up to 18% of viewport height. The hero preview draws the same class model in a scissored rectangle of the world renderer with its own camera and lights. It therefore shares the WebGL context. The pause menu repeats the controls from the help popover, and tall menus scroll within the panel.

The weapon slot reads from the same equipped data as the comparison panel, live stats and Three.js preview. The HUD shows charge and reads effective weapon damage, attack interval, movement speed and defenses from the game. Status and relic timers use simulation time. Ability casts and tooltips read the same ranked values in `src/heroes/ability-ranks.js` and the individual ability definitions. Tooltip damage and healing are base values at the displayed rank. The battle stat block shows live attack modifiers. `src/cards/icons.js` supplies original SVG paths to the HUD, world labels, cards and satchel.

Each visit builds a scene from the authored layout and its seed. Procedural props, ground meshes, lighting and fog define the region palette. Water and chasms have recessed surfaces. Grass, gravel and flowers use instancing. Tall blockers lower when an actor is behind them, and actors pose from their live combat states. Telegraphs draw their circle, annulus, cone or lane at ground level using the engine's dimensions. Scene-local resources own shared mesh geometry and materials, transient footprints and instance buffers. Room changes dispose the preceding scene, including its shadow map. The renderer caps pixel ratio at two, uses a single directional shadow map and limits dynamic shadow casters. WebGL initialization failure or context loss displays an error, and context loss pauses play.

`src/world/scene/weapon-model.js` builds the weapon silhouettes and animated infusion accents in code. The world, portrait and weapon pickups share the models. The scene builds geometry for thrusts, sweeps and arcs, poses the held models, and draws the original ability glyphs in their damage-type colors. Combat effects render below hostile telegraph outlines. Fire uses one local light without shadows. Shader-based additive halos are pooled at eight per scene and turn off when the smoothed frame time exceeds 18.4 ms. The pause switch can disable the halos. Web Audio layers a different synthesized cue per weapon and infusion within its existing voice limit.

## Enemy overhaul (stage 7)

`docs/design/world/17-enemy-overhaul.md` is the spec. Each land has a file in `src/encounters/lands/` (`meadows`, `whisperwood`, `rootways`, `lagoon`, `archive`, `gallowmere`, `cellars`) exporting `enemies` and `behaviors`; `lands/index.js` joins them in world order (`LANDS`, `landEnemies`, `landOf`, `enemyGroups`). `enemies.js` lists the land rosters first, then every old id no land reworked (`legacy.js` holds the original 17). Reworked ids keep their old behavior and gain `role`, `attacks`, `weakness` and `death`; new ids start as stubs built with `lands/kit.js` (`rosterEnemy`, `reworked`, a generic role behavior) until a land worker writes the real one.

A definition carries `role` (one of the twelve in `squad.js`), `attacks` (`{ id, telegraph, shape, heavy? }`, shape one of cone, lane, ring, glyph, puddle, trail, arc, line), `weakness`, `death`, `reach` and `heavy`. Hit damage comes from `difficulty.js`: `hitDamage(land)` sets the share of a starting hero one basic hit takes (12% Meadows, 15% Whisperwood, Rootways and Lagoon, 18% Archive and Gallowmere, 22% Cellars, heavy hitters x1.5), `HP_MULT` the health factor over the old roster and `dangerScale` the per-room scale `Game.createEnemy` applies.

`squad.js` is a per-room coordinator (`game.room.squad`). Enemies ask it: `requestAttack` (close attackers capped at two, three from danger 3; ranged at two; no two strikes resolve within .3 s; every grant lapses by itself), `flankSlot` and `flankPoint`, `rangedPoint` (a line to the player that no melee ally crosses), `weakestAlly`, `callForHelp` and `retreatCheck`. It uses hashes of entity ids and the clock, never `game.random`, so combat RNG is untouched. The behavior kit extends `awareness.js` (strafe, retreat to range, hide and ambush, circle and commit, formation advance, player habit) and `combat.js` (telegraph constructors with a `style`, `chain` for delayed and chained telegraphs, `hazard` for owned ground zones, `bounceShot` for wall-bouncing shots, `pullPlayer` and `inflict` for the statuses slow, root, mark, burn and pull). `windup` raises every warning to at least .35 s, or .6 s with `heavy`. Projectiles accept `wallBounces`.

`elites.js` holds nine affixes: `ironbound`, `inkwarded` and `fleet` (old ids and numbers kept) plus `volatile`, `vengeful`, `shielded`, `summoner`, `mirror` and `hunter`. Each has `name`, `tag`, `aura` and `text`; rules run from `updateElites` (every step), `eliteSpawned`, `eliteDied` (which also tells allies) and the mirror's reflection inside `enemyDefense`. A death effect event `effect` with kind `death` carries `death` and `role`. `test-support/enemy-balance.js` prints the balance table (`node test-support/enemy-balance.js`), and `tests/balance.test.mjs` holds the bands.

## Verification

The Node suite checks all 31 screens and their reciprocal exits, authored door and spawn clearance, encounter pools, seeded elites, leap locks and landings, both lever shortcuts, and the M10 chest. It covers old and new saves, travel, echo recovery, satchel levels and persistent boss defeats. Town tests exercise paused conversation, boss-conditioned greetings, journal persistence, legacy save defaults, forge prices and caps, and the upgraded rank and damage shown in the HUD tooltip. The original Meadows runs remain in the suite. Four extended runs walk from T3 and beat both bosses through normal inputs with incoming damage enabled.

Stage 2 tests exercise story routes and failure warnings with save and reload, the companion steering and damage limits, market pricing and the lifecycle of all eight incident types. Renderer tests build and dispose all 31 scenes repeatedly, test actor silhouettes and finite transforms, compare telegraph footprints to engine dimensions, and round-trip camera projection and aim across viewport sizes. The browser entry and local module graph are checked from `index.html` in Node. HUD tests check every ability rank, icon coverage, cooldown sweep and ready state, the shared portrait poses, and arena clearance and ray alignment at 1024×600, 1280×720, 1440×900 and 1920×1080. Visual quality, device frame rate and live WebGL context recovery require browser playtesting.

Stage 3 tests cover each basic attack's shape and type, charge and draw, the six infusion effects, ground and forge confirmations, reward distribution, strict equipment validation and legacy saves. The disposal test cycles all 66 weapon and infusion combinations through the scene and portrait, verifies finite transforms, measures room resource counts after warm-up and checks disposal. The UI test uses a fake document to exercise the comparison panel and glow switch.

### Stage 3 balance replay

`node test-support/weapon-balance.js` runs each class with its starter and starting sigils over the same three seeds (42, 513 and 90210). Each trial starts fresh in Gate Field, Flower Ring, Listening Path, Beetle Tunnels, Mother's Bowl or Surveyor's Heart. The controller walks, attacks, casts, dashes and drinks with ordinary inputs. It keeps a larger gap for the two ranged classes and tries to flank Shellbacks. Each trial has a 90-second cap. The same driver ran against a pre-change source snapshot and the Stage 3 build.

| Class | Rooms cleared (of 12) | Rooms, mean clear time | Mother Gumroot, mean | Root Surveyor, mean |
| --- | ---: | ---: | ---: | ---: |
| Rogue | 12 → 12 | 13.4 → 13.4 s | 8.2 → 8.8 s | 10.7 → 10.8 s |
| Priest | 12 → 12 | 25.0 → 11.0 s | 19.8 → 12.2 s | 17.3 → 13.3 s |
| Warlock | 10 → 12 | 21.5 → 9.9 s | 40.6 → 11.3 s | 12.0 → 10.6 s |
| Druid | 12 → 12 | 11.5 → 9.5 s | 8.3 → 8.7 s | 13.3 → 15.1 s |

All classes won all three trials against each boss before and after. Room means use successful clears. The driver also prints average HP lost and damage dealt across all trials. The Priest's Dawn Scepter now hits a second enemy in line at half damage. The Warlock's Hush Ember hits harder and travels faster. The replay measures starter performance over these seeds. Player feel, visual legibility and 60 fps remain for browser playtesting.
