# Stage 7: enemy overhaul (land rosters, better AI, harder game)

Why: today's enemies feel generic and the game is too easy. Decisions by the user: **replace most
enemies** with a roster per land, with unique attacks and AI, and make the game **hard but fair**.
Do not run git commands; the coordinator commits. Read 01-story, 02-world, 13, 14, 15, 16 and
`docs/ARCHITECTURE.md`, then `src/encounters/` (`enemies.js`, `behaviors.js`, `awareness.js`,
`combat.js`, `waves.js`, `split.js`) before starting.

Three phases. Each has workers that run at the same time in one folder, so **edit only the files
your part owns**; ask the coordinator about anything else.

## 1. Difficulty target: hard but fair
Numbers to hit, checked by a balance script (`tests/balance.test.mjs` plus a printed table):
- A basic enemy hit takes about 12% of a starting hero's health in the Meadows, 15% in the Lagoon and
  Whisperwood, 18% in the Archive and Gallowmere, 22% in the Bone Cellars (scale with each class's
  armor and resist; heavy hitters ×1.5). A careless player dies in a few rooms of the Meadows.
- A group takes 15 to 25 seconds to kill for a hero with the starting weapon, 25 to 35 in danger 3-4.
- Every telegraph stays readable and dodgeable. Fair means: a warning always comes first, the
  warning lasts at least 0.35 s for fast attacks and 0.6 s for heavy ones, the size of the danger
  zone is shown, and nothing hits twice in the same instant from two sources the player cannot see.
- Difficulty comes from **combinations and positioning**, not from big numbers alone. Raise health
  and damage moderately (about 1.3x to 1.6x current by the Cellars), raise the number of enemies a
  little, and make groups cover each other. Existing floor scaling in `waves.js` and the elite rules
  in `world.js` stay compatible, but elites get **real mechanics** (section 4), not only +24% health.
- Do not make bosses harder here. Do not change hero stats unless the balance script proves it
  necessary; if so, report it.
- Echo rewards and loot scale with the new difficulty so the economy stays about the same per hour.

## 2. Enemy roster per land
Each enemy has: a one-line identity, a **role** (see 3), at least two distinct attacks with
telegraphs, one behavior that reacts to the player (position, ability use, health, allies), a
visible weakness, and a death effect. Four enemies per land. Ids below are the contract between the
parts. "(rework)" means the id exists and keeps working; the rest are new.

**Marmalade Meadows** (childhood: too bright, friendly and strange; danger 1)
- `hedge-jack`: hides in grass and hedges; pops out to lunge when you pass, then retreats to hide.
  Skirmisher. Weak when caught out of cover.
- `pinwheel-pest`: spins up, then charges in a straight line and gets dizzy. Charger. Hit it while
  dizzy.
- `honeycap-brute` (rework of gumroot's slot, new id): three-hit sticky combo, the last is a slam
  that leaves a slowing honey puddle. Bruiser.
- `marble-slinger`: rolls bouncing marbles off the walls, keeps distance, and flees when cornered.
  Ranged.

**Whisperwood** (secrets; it listens; danger 2)
- `hushling`: copies your last movement ability a moment later (a dash toward where you were).
  Mimic. Stand still to confuse it.
- `thorn-listener`: rooted turret that only attacks when you run, dash or cast near it; hit it from
  quiet. Sentry.
- `veil-stalker`: nearly invisible until close, circles to your back, strikes from behind, shows up
  when it attacks. Flanker.
- `moss-choir`: three small casters that sing in sync; their burst grows with how many live.
  Support/caster; killing one at a time is the answer.

**Rootways** (under, danger 2)
- `burrow-grub`: digs under the floor and erupts beneath you after a marker. Ambusher.
- `spore-puffer`: leaves a spore cloud zone that ticks damage; pops when killed (choose where).
  Zoner.
- `knot-warden`: heavy shield blocks the front; slow turn; weak back. Tank.
- `rootweaver`: roots you in place with a telegraphed vine, then allies punish. Controller.

**Drowned Lagoon** (loss; danger 2)
- `tide-mourner` (rework): drags you with a line, strikes, and drags again if it hits.
- `marsh-diver` (rework): submerges between attacks and surfaces under you; vulnerable when it
  surfaces.
- `bell-hand`: rings a sunk bell in a growing pulse; the pulse pushes you toward other enemies.
  Zoner/support.
- `barnacle-knight`: shield and spear, advances in a line with others, breaks formation if you split
  them. Tank.

**Sunken Archive** (what was buried; danger 3)
- `page-moth` (rework): swoops in pairs, now crosses paths so dodging one means meeting the other.
- `binder` (rework): the seal roots you only if an ally is also near; killing it lifts every seal.
- `index-wraith`: marks floor tiles with glyphs, then detonates them in order; reads your path.
  Zoner.
- `ink-scribe`: leaves ink pools that slow you and heal enemies standing in them; keeps away.
  Support.

**Gallowmere** (grief; danger 3)
- `weeper` (rework): wail ring plus a second, delayed ring; stops grieving (enrages) when an ally
  dies nearby.
- `hearse-bearer` (rework): slam cone then coffin that opens with small hounds; hounds are weaker
  but fast.
- `grave-hound` (rework): pack tactics: two circle and bait, one lunges when you commit.
- `lamplighter`: a duelist who lights lamps around the room; standing in lamplight he is faster and
  deadlier, in the dark slower; you can put lamps out by hitting them. Duelist.

**Bone Cellars** (what was burned; danger 4)
- `ash-crawler` (rework): leaves burning trails; multiple crawlers weave trails to fence you in.
- `kiln-thrall` (rework): burning aura and hot-brick throws; aura grows as its health drops.
- `cinder-sentinel`: rooted by a kiln mouth, fires lanes of cinders that sweep; breakable core.
  Sentry.
- `bone-furnace`: slow giant that stokes itself with nearby bones; lights the floor in a ring when it
  stomps. Bruiser with a window to punish.

Old ids not listed (`bramble-stalker`, `gumroot`, `rust-tinker`, `shellback`, `storm-harpy`,
`lantern-duelist`, `bog-witch`, `candle-acolyte`) stay defined and tested (saves and bosses use some)
but leave the land pools. `storm-harpy` is kept for the future Stormspire. Mother Gumroot's split
children and the Folio Anchors are unchanged.

## 3. AI toolkit (Phase 1, Core)
Build in `src/encounters/` so land workers only write content:
- **Roles and squads** (`squad.js`): each room's enemies get roles from their definitions (bruiser,
  skirmisher, ranged, support, tank, flanker, zoner, sentry, controller, charger, mimic, duelist). A
  squad coordinator hands out attack permissions (max simultaneous attackers by room danger),
  assigns flank slots, keeps ranged units off melee lines, lets support units pick the weakest ally
  to protect or heal, and lets a unit call for help or retreat at low health. It must be
  deterministic (seeded) and must not stall the game.
- **Behavior kit** (extend `awareness.js` and `combat.js`): reusable moves (bait and punish,
  strafe, retreat to range, hide and ambush, burrow, circle-and-commit, formation advance, lane and
  zone telegraphs, delayed and chained telegraphs, ground hazards with owner and duration,
  projectiles that bounce, status effects: slow, root, mark, burn, pull). Every telegraph is
  shown by a visible shape with a color for the damage type, and is cancelable by stagger.
- **Player-reactive tricks** from stage 5 (reading) are available at a small scale: a few enemies
  can react to dashing, healing or standing still.
- **Elites**: replace the three number-only affixes with mechanics (keep ids `ironbound`, `inkwarded`,
  `fleet` working for old saves) and add at least five new ones that change behavior, for example:
  `volatile` (dies in an explosion telegraph), `vengeful` (enrages when an ally dies), `shielded`
  (breakable ward first), `summoner` (calls two weak minions once), `mirror` (reflects one projectile
  type), `hunter` (always flanks). One elite per room at most. Each has a name tag, an aura color
  and a text line shown with the enemy.
- **Difficulty and pools**: new enemy pools per land in `waves.js`, authored groups in the world
  files updated to the new ids (the world files are owned by Core only in Phase 1, for pool edits),
  new `danger` scaling hooks, the balance script and test.
- **Catalog and tests**: a registry `src/encounters/lands/index.js` that loads one file per land
  (`meadows.js`, `whisperwood.js`, `rootways.js`, `lagoon.js`, `archive.js`, `gallowmere.js`,
  `cellars.js`), each exporting `enemies` (definitions) and `behaviors`. Phase 1 creates these files
  as small stubs that define the roster ids with placeholder stats and a safe generic behavior built
  from the toolkit, so every id is spawnable and the game still runs end to end. A test checks that
  every id in section 2 exists, has a role, at least two attacks, a weakness and a death effect, and
  that every authored group refers to existing ids. The dev test room (`src/dev/`) lists them
  grouped by land.

## 4. Phases and parts
**Phase 1 (two workers now):**
- **Core**, owns `src/encounters/` (not `boss/`, not `lands/<land>.js` bodies beyond the stubs),
  `src/engine/`, `src/world/*.js` (pool edits only), `src/dev/{sandbox,arenas,workshop,fixtures,main}.js`,
  `src/dev/README.md`, `README.md`, `AGENTS.md`, `tests/`.
- **Visuals**, owns `src/world/scene/`, `src/presentation/`, `src/cards/`, `src/art/`, `src/audio/`,
  `src/app.js`, `src/dev/panel.js`, `src/dev/dev.css`. Builds three.js models and 2D roster art for
  every new id in section 2, a model set per role so rework ids look different too, shared
  telegraph styles (cone, lane, ring, glyph tile, hazard puddle, trail, shield arc), status effect
  markers (slow, root, mark, burn, pulled), elite auras and name tags, hit and death effects per
  enemy family, and enemy sound cues per land. Readable on every background.

**Phase 2 (two workers, one per half):**
- Land worker 1: Meadows, Whisperwood, Rootways. Owns `src/encounters/lands/{meadows,whisperwood,rootways}.js`
  and `tests/lands-early.test.mjs`.
- Land worker 2: Lagoon, Archive, Gallowmere, Cellars. Owns `src/encounters/lands/{lagoon,archive,gallowmere,cellars}.js`
  and `tests/lands-late.test.mjs`.
Each fills in the real stats, attacks, AI and tests; writes down in the land file header what the
enemy does and how to beat it. May request toolkit additions from the coordinator.

**Phase 3 (one visuals worker):** fits models and telegraphs to the actual attacks, tunes the
numbers with the balance script, final polish.

## 5. Contract between parts
- Enemy `definition` fields: `id`, `name`, `role`, `hp`, `speed`, `radius`, `armor`, `resist`,
  `damage`, `type`, `range`, `color`, `attacks` (array of `{ id, telegraph, shape }` where shape is
  one of the telegraph styles), `weakness` (text), `death` (effect id), `aura` optional, `flies` /
  `aquatic` / `spawnTag` as today. Visuals read `role`, `attacks[].shape` and `death`.
- Telegraph shapes: `cone`, `lane`, `ring`, `glyph`, `puddle`, `trail`, `arc`, `line` (pull). New
  shapes need a message to the coordinator.
- New status ids: `slow`, `root`, `mark`, `burn`, `pull`; elite affix ids and aura colors as in 3.
- Anything the UI must show goes through existing HUD and effect events; ask if a new event kind is
  needed.

## 6. Verification and report
No one tests in a browser for you. Use `npm test`, `node --check`, and headless scripts: a run of
every enemy against every class, a balance table (time to kill, hits to die per land), and fake-scene
smoke builds. End with: files changed, what was verified and how, what was not verified, deviations.
